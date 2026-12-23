// Il cancello di accesso, senza React: da che punto si trova l'utente (accesso, attivazione 2FA, verifica 2FA,
// pronto) e le azioni che lo fanno avanzare. L'app e il servizio dati esistono solo a `aal2`, cioè dopo password
// e seconda verifica. Il disegno delle schermate sta negli altri file di questa cartella.
//
// Nessun log: password e codici non escono mai da qui.
import type { DataService } from '../data/DataService';
import type { ClienteAuth, ErroreAuth, SessioneAuth } from './tipi';

export interface Utente {
  id: string;
  email: string;
}

export type Fase =
  /** Si sta leggendo la sessione salvata. */
  | { tipo: 'avvio' }
  | { tipo: 'accesso' }
  | { tipo: 'attiva-2fa'; utente: Utente }
  | { tipo: 'verifica-2fa'; utente: Utente }
  | { tipo: 'pronto'; utente: Utente }
  /** Non si riesce a sapere a che punto è l'utente (di solito: manca la rete). */
  | { tipo: 'errore' };

export interface Stato {
  fase: Fase;
  /** Il servizio dati dell'utente a `aal2`; assente in ogni altra fase. */
  servizio?: DataService;
}

export interface OpzioniSessione {
  /** Un servizio nuovo sul client condiviso. */
  creaServizio: () => DataService;
  /** Si chiama quando il servizio cambia: svuota la cache delle schermate (`invalidaDati`). */
  alCambioServizio: () => void;
}

export const MESSAGGI = {
  credenziali: 'Email o password non corretti.',
  rete: 'Non riesco a collegarmi. Controlla la connessione e riprova.',
  troppi: 'Troppi tentativi. Riprova tra qualche minuto.',
  codice: 'Codice non valido o scaduto. Riprova.',
  generico: 'Qualcosa è andato storto. Riprova.',
} as const;

/** Cifre del codice di una app di autenticazione. */
export const CIFRE_CODICE = 6;

/** Toglie spazi e trattini (le app li mostrano a gruppi) e dice se restano esattamente 6 cifre. */
export function ripulisciCodice(testo: string): string {
  return testo.replace(/[\s-]/g, '');
}
export const codiceValido = (testo: string) => new RegExp(`^\\d{${CIFRE_CODICE}}$`).test(ripulisciCodice(testo));

const senzaRete = (e: ErroreAuth) =>
  e.name === 'AuthRetryableFetchError' || e.name === 'TypeError' || e.status === 0 || (e.status !== undefined && e.status >= 500);

/** Messaggio per chi sta accedendo: lo stesso per email sbagliata, password sbagliata o utente sconosciuto. */
export function messaggioAccesso(e: ErroreAuth): string {
  if (senzaRete(e)) return MESSAGGI.rete;
  if (e.status === 429 || e.code === 'over_request_rate_limit') return MESSAGGI.troppi;
  return MESSAGGI.credenziali;
}

/** Messaggio per un passo della 2FA che non è l'inserimento del codice (elenco, creazione, sfida). */
export function messaggioPasso(e: ErroreAuth): string {
  if (senzaRete(e)) return MESSAGGI.rete;
  if (e.status === 429 || e.code === 'over_request_rate_limit') return MESSAGGI.troppi;
  return MESSAGGI.generico;
}

/** Messaggio per chi sta inserendo il codice a 6 cifre. */
export function messaggioCodice(e: ErroreAuth): string {
  if (senzaRete(e)) return MESSAGGI.rete;
  if (e.status === 429 || e.code === 'over_request_rate_limit') return MESSAGGI.troppi;
  if (e.status === undefined || e.status === 400 || e.status === 422) return MESSAGGI.codice;
  return MESSAGGI.generico;
}

export interface AttivazioneInCorso {
  fattoreId: string;
  /** Immagine SVG del codice QR, così come la restituisce la libreria (da mostrare come immagine). */
  qr: string;
  /** La chiave da copiare a mano nell'app di autenticazione. */
  chiave: string;
}

/** Risultato di un'azione: niente se riuscita, altrimenti il messaggio da mostrare. */
export type Messaggio = string | undefined;

const utenteDa = (s: SessioneAuth): Utente => ({ id: s.user.id, email: s.user.email ?? '' });

export class Sessione {
  private stato: Stato = { fase: { tipo: 'avvio' } };
  private readonly ascoltatori = new Set<() => void>();
  private servizioDi?: string;
  private iscrizione?: { unsubscribe(): void };
  private generazione = 0;
  private preparazione?: Promise<AttivazioneInCorso | { errore: string }>;

  constructor(
    private readonly client: ClienteAuth,
    private readonly opzioni: OpzioniSessione,
  ) {}

  // --- Stato osservabile (useSyncExternalStore) -------------------------------------------------

  leggi = (): Stato => this.stato;

  iscrivi = (f: () => void): (() => void) => {
    this.ascoltatori.add(f);
    return () => { this.ascoltatori.delete(f); };
  };

  private imposta(fase: Fase) {
    const id = fase.tipo === 'pronto' ? fase.utente.id : undefined;
    let servizio = this.stato.servizio;
    // Il servizio dati vive solo a `aal2` ed è di un solo utente: all'uscita, o con un altro utente, se ne
    // fa uno nuovo e si svuota la cache, così nessun dato resta visibile al successivo.
    if (id !== this.servizioDi) {
      const aveva = this.servizioDi !== undefined;
      this.servizioDi = id;
      servizio = id === undefined ? undefined : this.opzioni.creaServizio();
      if (aveva || id !== undefined) this.opzioni.alCambioServizio();
    }
    this.stato = { fase, servizio };
    this.ascoltatori.forEach((f) => f());
  }

  // --- Avvio e ascolto della sessione -----------------------------------------------------------

  /** Legge la sessione salvata e si mette in ascolto: uscita (anche da un'altra scheda) e cambio di utente. */
  async avvia(): Promise<void> {
    this.iscrizione?.unsubscribe();
    const { data } = this.client.auth.onAuthStateChange((evento, sessione) => {
      const idAttuale = 'utente' in this.stato.fase ? this.stato.fase.utente.id : undefined;
      if (evento === 'SIGNED_OUT' || (evento === 'SIGNED_IN' && sessione?.user.id !== idAttuale)) {
        // La libreria vuole che dentro questa funzione non si chiamino altri suoi metodi: si rimanda.
        setTimeout(() => { void this.ricalcola(); }, 0);
      }
    });
    this.iscrizione = data.subscription;
    await this.ricalcola();
  }

  /** Smette di ascoltare. */
  ferma(): void {
    this.iscrizione?.unsubscribe();
    this.iscrizione = undefined;
    this.generazione++;
  }

  /** A che punto è l'utente, dalla sessione salvata e dal livello di garanzia (`aal`). */
  async ricalcola(): Promise<void> {
    const mia = ++this.generazione;
    const fase = await this.valutaFase();
    // Una valutazione più recente vince: non si sovrascrive con una risposta arrivata in ritardo.
    if (mia === this.generazione) this.imposta(fase);
  }

  private async valutaFase(): Promise<Fase> {
    try {
      const { data, error } = await this.client.auth.getSession();
      if (error) return { tipo: 'errore' };
      if (!data?.session) return { tipo: 'accesso' };
      const utente = utenteDa(data.session);
      const livello = await this.client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (livello.error || !livello.data) return { tipo: 'errore' };
      const { currentLevel, nextLevel } = livello.data;
      if (currentLevel === 'aal2') return { tipo: 'pronto', utente };
      // Con un fattore verificato il livello successivo è aal2: si chiede il codice; senza, si attiva la 2FA.
      return nextLevel === 'aal2' ? { tipo: 'verifica-2fa', utente } : { tipo: 'attiva-2fa', utente };
    } catch {
      return { tipo: 'errore' };
    }
  }

  // --- Azioni -----------------------------------------------------------------------------------

  async accedi(email: string, password: string): Promise<Messaggio> {
    try {
      const { data, error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return messaggioAccesso(error);
      if (!data?.session) return MESSAGGI.credenziali;
    } catch {
      return MESSAGGI.rete;
    }
    await this.ricalcola();
    return undefined;
  }

  async esci(): Promise<void> {
    try {
      await this.client.auth.signOut();
    } catch {
      // Senza rete la libreria toglie comunque la sessione da questo telefono.
    }
    await this.ricalcola();
  }

  /**
   * Prepara l'attivazione: toglie le attivazioni lasciate a metà (fattori non verificati) e ne crea una nuova.
   * Restituisce i dati da mostrare, oppure il messaggio d'errore.
   * Ne gira una sola alla volta: chi chiama mentre è in corso (StrictMode) riceve lo stesso risultato. Due in
   * parallelo si cancellerebbero i fattori a vicenda.
   */
  preparaAttivazione(): Promise<AttivazioneInCorso | { errore: string }> {
    this.preparazione ??= this.nuovaAttivazione().finally(() => { this.preparazione = undefined; });
    return this.preparazione;
  }

  private async nuovaAttivazione(): Promise<AttivazioneInCorso | { errore: string }> {
    try {
      const elenco = await this.client.auth.mfa.listFactors();
      if (elenco.error || !elenco.data) return { errore: elenco.error ? messaggioPasso(elenco.error) : MESSAGGI.generico };
      for (const f of elenco.data.all) {
        if (f.factor_type === 'totp' && f.status !== 'verified') {
          await this.client.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      // Un nome diverso ogni volta: il servizio rifiuta un secondo fattore con un nome già usato (anche vuoto).
      const { data, error } = await this.client.auth.mfa.enroll({
        factorType: 'totp', friendlyName: `totp ${new Date().toISOString()}`,
      });
      if (error || !data) return { errore: error ? messaggioPasso(error) : MESSAGGI.generico };
      return { fattoreId: data.id, qr: data.totp.qr_code, chiave: data.totp.secret };
    } catch {
      return { errore: MESSAGGI.rete };
    }
  }

  /** Conferma l'attivazione con il primo codice. */
  async confermaAttivazione(fattoreId: string, codice: string): Promise<Messaggio> {
    return this.verificaCodice(fattoreId, codice);
  }

  /** Seconda verifica a ogni accesso, con il fattore già attivo. */
  async verifica(codice: string): Promise<Messaggio> {
    try {
      const elenco = await this.client.auth.mfa.listFactors();
      if (elenco.error || !elenco.data) return elenco.error ? messaggioPasso(elenco.error) : MESSAGGI.generico;
      const fattore = elenco.data.all.find((f) => f.factor_type === 'totp' && f.status === 'verified');
      if (!fattore) return MESSAGGI.generico;
      return this.verificaCodice(fattore.id, codice);
    } catch {
      return MESSAGGI.rete;
    }
  }

  private async verificaCodice(fattoreId: string, codice: string): Promise<Messaggio> {
    if (!codiceValido(codice)) return MESSAGGI.codice;
    try {
      const sfida = await this.client.auth.mfa.challenge({ factorId: fattoreId });
      if (sfida.error || !sfida.data) return sfida.error ? messaggioPasso(sfida.error) : MESSAGGI.generico;
      const { error } = await this.client.auth.mfa.verify({
        factorId: fattoreId, challengeId: sfida.data.id, code: ripulisciCodice(codice),
      });
      if (error) return messaggioCodice(error);
    } catch {
      return MESSAGGI.rete;
    }
    await this.ricalcola();
    return undefined;
  }
}
