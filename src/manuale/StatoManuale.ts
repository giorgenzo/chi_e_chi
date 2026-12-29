// Lo stato di «Aggiungi a mano»: la bozza, il catalogo letto e l'invio in coda. Sta fuori da React (come StatoCoda)
// così si prova senza browser. Scrive solo Proposte in attesa: nel catalogo non entra niente.
import { ErroreCoda, frasePerErrore } from '../coda/errori';
import type { ServizioCoda } from '../coda/servizio';
import { bozzaVuota, valuta, type Bozza } from './bozza';
import { preparaCatalogo, type Catalogo } from './catalogo';

export interface VistaManuale {
  bozza: Bozza;
  /** Assente finché il catalogo non è arrivato. */
  catalogo?: Catalogo;
  fase: 'modulo' | 'invio' | 'fatto';
  erroreLettura?: string;
  erroreInvio?: string;
}

export const DATI_CAMBIATI = 'Nel frattempo i dati o la coda sono cambiati: controlla e riprova.';

export class StatoManuale {
  private stato: VistaManuale = { bozza: bozzaVuota(), fase: 'modulo' };
  private readonly ascoltatori = new Set<() => void>();
  /** Un invio non ha avuto risposta: la proposta potrebbe essere entrata comunque. */
  private tentata = false;

  constructor(private readonly servizio: ServizioCoda, private readonly dopoScrittura: () => void = () => {}) {}

  iscrivi = (f: () => void) => {
    this.ascoltatori.add(f);
    return () => { this.ascoltatori.delete(f); };
  };

  leggi = (): VistaManuale => this.stato;

  private cambiaStato(parziale: Partial<VistaManuale>) {
    this.stato = { ...this.stato, ...parziale };
    this.ascoltatori.forEach((f) => f());
  }

  private async leggiCatalogo(): Promise<Catalogo> {
    const { tabelle, proposte } = await this.servizio.perImport();
    return preparaCatalogo(tabelle, proposte);
  }

  async carica() {
    this.cambiaStato({ erroreLettura: undefined });
    try {
      this.cambiaStato({ catalogo: await this.leggiCatalogo() });
    } catch (errore) {
      this.cambiaStato({ erroreLettura: frasePerErrore(errore) });
    }
  }

  cambia(parziale: Partial<Bozza>) {
    const prima = this.stato.bozza;
    const bozza = { ...prima, ...parziale };
    // Cambiando club o tipo, ciò che dipendeva da quello di prima non vale più.
    if (bozza.clubId !== prima.clubId || bozza.tipo !== prima.tipo) {
      Object.assign(bozza, {
        ruoloId: undefined, incaricoId: undefined, qualifica: '', dicitura: '', area: '', responsabile: '',
      }, parziale);
    }
    if (bozza.tipo !== prima.tipo) Object.assign(bozza, { data: '', nota: '' });
    this.tentata = false;
    this.cambiaStato({ bozza, erroreInvio: undefined });
  }

  /** La scorciatoia da un ruolo occupato: un'uscita con club e persona già scelti. La fonte resta. */
  preparaUscita(clubId: string, incaricoId?: string) {
    this.cambia({ tipo: 'uscita', clubId, incaricoId });
  }

  async invia() {
    const { catalogo, bozza, fase } = this.stato;
    if (fase !== 'modulo' || !catalogo || !valuta(bozza, catalogo).proposta && !this.tentata) return;
    this.cambiaStato({ fase: 'invio', erroreInvio: undefined });
    try {
      // Prima di scrivere si ricontrolla tutto sui dati di adesso.
      const adesso = await this.leggiCatalogo();
      const v = valuta(bozza, adesso);
      // Già in coda dopo un tentativo senza risposta: è entrata.
      if (!(this.tentata && v.giaInCoda)) {
        if (!v.proposta) {
          this.cambiaStato({ fase: 'modulo', catalogo: adesso, erroreInvio: DATI_CAMBIATI });
          return;
        }
        this.tentata = true;
        await this.servizio.inserisci([v.proposta]);
      }
      this.tentata = false;
      this.cambiaStato({ fase: 'fatto' });
      this.dopoScrittura();
    } catch (errore) {
      const e = errore instanceof ErroreCoda ? errore : new ErroreCoda('sconosciuto');
      this.cambiaStato({ fase: 'modulo', erroreInvio: frasePerErrore(e) });
    }
  }

  /** «Aggiungine un'altra»: bozza vuota e catalogo riletto (la coda è cambiata). */
  async ricomincia() {
    this.tentata = false;
    this.cambiaStato({ bozza: bozzaVuota(), fase: 'modulo', catalogo: undefined, erroreInvio: undefined });
    await this.carica();
  }
}
