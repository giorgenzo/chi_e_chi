// Lo stato della schermata «Da approvare»: cosa si vede, cosa è in corso, cosa è andato storto.
// Sta fuori da React (come `Sessione` per l'accesso) così si prova senza browser; React lo legge con
// `useSyncExternalStore` (contesto.tsx). Lo condividono l'ingresso (il numero) e la schermata.
import type { RuoloMembro } from '../auth/contestoAccount';
import type { Attendibilita } from '../domain/types';
import { frasePerErrore } from './errori';
import type { DatiCoda, ServizioCoda } from './servizio';

export type FiltroCoda = 'in-attesa' | 'decise';

export interface StatoVista {
  /** Il ruolo dell'utente: `undefined` finché non si sa, `null` se non si è riusciti a leggerlo. */
  ruolo: RuoloMembro | null | undefined;
  /** Il numero sull'ingresso; assente finché non si sa. */
  inAttesa?: number;
  filtro: FiltroCoda;
  /** Assente finché la prima lettura non è arrivata. */
  dati?: DatiCoda;
  /** Vero durante la prima lettura. */
  caricamento: boolean;
  /** La lettura è fallita: la frase da mostrare con «Riprova». */
  erroreLettura?: string;
  /** Proposte con una richiesta in corso (i loro tasti stanno fermi). */
  occupate: ReadonlySet<string>;
  /** Una frase per proposta, quando una decisione non è riuscita. */
  errori: Readonly<Record<string, string>>;
}

export class StatoCoda {
  private stato: StatoVista = {
    ruolo: undefined, filtro: 'in-attesa', caricamento: false, occupate: new Set(), errori: {},
  };
  private readonly ascoltatori = new Set<() => void>();
  /** Cresce a ogni lettura: una risposta arrivata in ritardo non scrive sopra una più recente. */
  private lettura = 0;

  /**
   * `dopoModifica` è `invalidaDati` dell'app: dopo un'approvazione il catalogo è cambiato e le schermate rileggono
   * (Novità mostra il Cambio).
   */
  constructor(readonly servizio: ServizioCoda, private readonly dopoModifica: () => void = () => {}) {}

  iscrivi = (f: () => void) => {
    this.ascoltatori.add(f);
    return () => { this.ascoltatori.delete(f); };
  };

  leggi = (): StatoVista => this.stato;

  private cambia(parziale: Partial<StatoVista>) {
    this.stato = { ...this.stato, ...parziale };
    this.ascoltatori.forEach((f) => f());
  }

  /** Chi non è Admin non vede né l'ingresso né la schermata, e non si chiede niente alla coda. */
  async impostaRuolo(ruolo: RuoloMembro | null) {
    this.cambia({ ruolo });
    if (ruolo === 'admin') await this.aggiornaConteggio();
  }

  async aggiornaConteggio() {
    try {
      this.cambia({ inAttesa: await this.servizio.inAttesa() });
    } catch {
      // Il numero è un di più: se non arriva, l'ingresso resta senza.
    }
  }

  /** Dopo un import la coda è cambiata: si aggiorna il numero sull'ingresso (l'elenco si rilegge quando si apre). */
  async dopoImport() {
    this.dopoModifica();
    await this.aggiornaConteggio();
  }

  scegliFiltro(filtro: FiltroCoda) {
    this.cambia({ filtro });
  }

  async carica() {
    const mia = ++this.lettura;
    this.cambia({ caricamento: this.stato.dati === undefined, erroreLettura: undefined });
    try {
      const dati = await this.servizio.leggi();
      if (mia !== this.lettura) return;
      this.cambia({
        dati, caricamento: false, erroreLettura: undefined,
        inAttesa: dati.proposte.filter((p) => p.stato === 'in-attesa').length,
      });
    } catch (errore) {
      if (mia !== this.lettura) return;
      this.cambia({ caricamento: false, erroreLettura: frasePerErrore(errore) });
    }
  }

  private async decidi(id: string, azione: () => Promise<void>, cambiaIlCatalogo: boolean) {
    if (this.stato.occupate.has(id)) return;
    const { [id]: _tolto, ...altri } = this.stato.errori;
    this.cambia({ occupate: new Set(this.stato.occupate).add(id), errori: altri });
    try {
      await azione();
    } catch (errore) {
      const occupate = new Set(this.stato.occupate);
      occupate.delete(id);
      this.cambia({ occupate, errori: { ...this.stato.errori, [id]: frasePerErrore(errore) } });
      // «Già decisa» o «non esiste più»: l'elenco era vecchio, lo si aggiorna.
      void this.carica();
      return;
    }
    const occupate = new Set(this.stato.occupate);
    occupate.delete(id);
    this.cambia({ occupate });
    // Prima il catalogo (le altre schermate rileggono), poi l'elenco della coda.
    if (cambiaIlCatalogo) this.dopoModifica();
    await this.carica();
  }

  approva(id: string, nota?: string) {
    return this.decidi(id, () => this.servizio.approva(id, nota), true);
  }

  scarta(id: string, nota?: string) {
    return this.decidi(id, () => this.servizio.scarta(id, nota), false);
  }

  confermaAttendibilita(id: string, attendibilita: Attendibilita) {
    return this.decidi(id, () => this.servizio.confermaAttendibilita(id, attendibilita), false);
  }
}
