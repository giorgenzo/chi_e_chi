// Lo stato della schermata «Importa da file»: scelta del file, anteprima, scrittura in coda. Sta fuori da React
// (come StatoCoda) così si prova senza browser. La lettura del file (e le sue librerie) si carica solo qui, quando serve.
import { ErroreCoda, frasePerErrore } from '../coda/errori';
import type { ServizioCoda } from '../coda/servizio';
import type { Anteprima } from './anteprima';
import type { FileLetto, FileScelto } from './lettura';

/** Quante proposte per richiesta. */
export const BLOCCO = 200;

export type FaseImporto =
  | { tipo: 'scelta'; errore?: string }
  | { tipo: 'lettura'; nomeFile: string }
  | { tipo: 'anteprima'; nomeFile: string; anteprima: Anteprima }
  | { tipo: 'scrittura'; scritte: number; totale: number }
  /** La scrittura si è fermata: quelle entrate restano in coda, «Riprova» scrive solo le altre. */
  | { tipo: 'interrotta'; scritte: number; totale: number; errore: string }
  /** `saltate`: nel frattempo il catalogo o la coda sono cambiati e non si possono più scrivere. */
  | { tipo: 'fatto'; scritte: number; saltate: number };

const caricaMotore = () => Promise.all([import('./lettura'), import('./anteprima')]);

/** La frase di un errore: quella del file così com'è, le altre senza testi tecnici. */
const frase = (errore: unknown) => (errore instanceof Error && errore.name === 'ErroreFile' ? errore.message : frasePerErrore(errore));

export class StatoImporto {
  private fase: FaseImporto = { tipo: 'scelta' };
  private readonly ascoltatori = new Set<() => void>();
  private file?: FileLetto;
  /** Le righe che entravano nell'anteprima confermata: si scrive solo ciò che l'Admin ha visto. */
  private confermate = new Set<number>();

  constructor(private readonly servizio: ServizioCoda, private readonly dopoScrittura: () => void = () => {}) {}

  iscrivi = (f: () => void) => {
    this.ascoltatori.add(f);
    return () => { this.ascoltatori.delete(f); };
  };

  leggi = (): FaseImporto => this.fase;

  private cambia(fase: FaseImporto) {
    this.fase = fase;
    this.ascoltatori.forEach((f) => f());
  }

  private async anteprima(file: FileLetto): Promise<Anteprima> {
    const [, { preparaAnteprima }] = await caricaMotore();
    const { tabelle, proposte } = await this.servizio.perImport();
    return preparaAnteprima(file, tabelle, proposte);
  }

  async scegli(scelto: FileScelto) {
    if (this.fase.tipo === 'lettura' || this.fase.tipo === 'scrittura') return;
    this.cambia({ tipo: 'lettura', nomeFile: scelto.name });
    try {
      const [{ leggiFile }] = await caricaMotore();
      this.file = await leggiFile(scelto);
      this.cambia({ tipo: 'anteprima', nomeFile: scelto.name, anteprima: await this.anteprima(this.file) });
    } catch (errore) {
      this.cambia({ tipo: 'scelta', errore: frase(errore) });
    }
  }

  annulla() {
    this.file = undefined;
    this.confermate = new Set();
    this.cambia({ tipo: 'scelta' });
  }

  async conferma() {
    if (this.fase.tipo !== 'anteprima') return;
    this.confermate = new Set(this.fase.anteprima.entrano.map((v) => v.riga));
    if (this.confermate.size > 0) await this.scrivi();
  }

  async riprova() {
    if (this.fase.tipo === 'interrotta') await this.scrivi();
  }

  /**
   * Prima di scrivere si rifà l'anteprima sui dati di adesso: ciò che è già in coda (anche di un tentativo di cui
   * si è persa la risposta) non si riscrive.
   */
  private async scrivi() {
    const totale = this.confermate.size;
    let scritte = this.fase.tipo === 'interrotta' ? this.fase.scritte : 0;
    this.cambia({ tipo: 'scrittura', scritte, totale });
    try {
      const adesso = await this.anteprima(this.file!);
      const daScrivere = adesso.entrano.filter((v) => this.confermate.has(v.riga));
      // Le confermate che risultano già in coda sono entrate (anche con un tentativo di cui si è persa la risposta).
      scritte = adesso.inCoda.filter((v) => this.confermate.has(v.riga)).length;
      const saltate = totale - scritte - daScrivere.length;
      for (let i = 0; i < daScrivere.length; i += BLOCCO) {
        this.cambia({ tipo: 'scrittura', scritte, totale });
        const blocco = daScrivere.slice(i, i + BLOCCO);
        await this.servizio.inserisci(blocco.map((v) => v.proposta));
        scritte += blocco.length;
      }
      this.cambia({ tipo: 'fatto', scritte, saltate });
    } catch (errore) {
      const e = errore instanceof ErroreCoda ? errore : new ErroreCoda('sconosciuto');
      this.cambia({ tipo: 'interrotta', scritte, totale, errore: frasePerErrore(e) });
    }
    this.dopoScrittura();
  }
}
