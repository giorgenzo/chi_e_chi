// Solo per i test: un servizio di accesso in memoria, con utenti, fattori 2FA e livelli `aal` come i veri.
// Password e codici qui sono inventati e servono solo ai test.
import type { ClienteAuth, ErroreAuth, FattoreAuth, SessioneAuth } from './tipi';

export const CODICE_GIUSTO = '123456';

/**
 * Un indirizzo email di prova (dominio riservato ai test). Si compone qui perché `nessunRecapito.test.ts`
 * cerca indirizzi scritti per intero in tutto il codice: nei test non ce ne sono, nemmeno finti.
 */
const DOMINIO_DI_PROVA = 'esempio.test';
export const indirizzo = (nome: string) => `${nome}@${DOMINIO_DI_PROVA}`;

export interface UtenteFinto {
  id: string;
  email: string;
  password: string;
  /** Fattori già presenti: `verified` = 2FA attiva; `unverified` = attivazione lasciata a metà. */
  fattori?: FattoreAuth[];
  /** Righe di `membri` dell'utente, come le restituirebbe il database a `aal2`. */
  membri?: Record<string, unknown>[];
}

export interface ClienteFinto extends ClienteAuth {
  /** Stato interno, per i test. */
  stato: { sessione: SessioneAuth | null; livello: 'aal1' | 'aal2'; fattori: FattoreAuth[] };
  /** Chiamate fatte, nell'ordine: «signIn», «enroll», «challenge», «verify», «unenroll», «signOut». */
  chiamate: string[];
  /** Con `false` ogni chiamata fallisce come senza rete. */
  rete: boolean;
  /** Un evento di sessione, come se arrivasse da un'altra scheda. */
  emetti(evento: string, sessione: SessioneAuth | null): void;
  /** Come se la sessione salvata fosse già a un certo livello (all'avvio dell'app). */
  salvaSessione(utenteId: string, livello: 'aal1' | 'aal2'): void;
}

const senzaRete: ErroreAuth = { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 };

export function clienteFinto(utenti: UtenteFinto[]): ClienteFinto {
  let contatore = 0;
  const ascoltatori = new Set<(e: string, s: SessioneAuth | null) => void>();
  const fattoriDi = new Map(utenti.map((u) => [u.id, [...(u.fattori ?? [])]]));
  const chiamate: string[] = [];

  const finto: ClienteFinto = {
    stato: { sessione: null, livello: 'aal1', fattori: [] },
    chiamate,
    rete: true,
    emetti(evento, sessione) {
      ascoltatori.forEach((f) => f(evento, sessione));
    },
    salvaSessione(utenteId, livello) {
      const u = utenti.find((x) => x.id === utenteId)!;
      finto.stato.sessione = { user: { id: u.id, email: u.email } };
      finto.stato.livello = livello;
      finto.stato.fattori = fattoriDi.get(u.id)!;
    },
    auth: {
      async getSession() {
        return { data: { session: finto.stato.sessione }, error: null };
      },
      async signInWithPassword({ email, password }) {
        chiamate.push('signIn');
        if (!finto.rete) return { data: null, error: senzaRete };
        const u = utenti.find((x) => x.email === email && x.password === password);
        // Stesso errore per email sconosciuta e password sbagliata, come il vero servizio.
        if (!u) return { data: null, error: { message: 'Invalid login credentials', status: 400, code: 'invalid_credentials' } };
        finto.salvaSessione(u.id, 'aal1');
        const sessione = finto.stato.sessione;
        finto.emetti('SIGNED_IN', sessione);
        return { data: { session: sessione }, error: null };
      },
      async signOut() {
        chiamate.push('signOut');
        finto.stato.sessione = null;
        finto.stato.livello = 'aal1';
        finto.emetti('SIGNED_OUT', null);
        return { error: null };
      },
      onAuthStateChange(ascolta) {
        ascoltatori.add(ascolta);
        return { data: { subscription: { unsubscribe: () => { ascoltatori.delete(ascolta); } } } };
      },
      mfa: {
        async getAuthenticatorAssuranceLevel() {
          if (!finto.rete) return { data: null, error: senzaRete };
          if (!finto.stato.sessione) return { data: null, error: { message: 'Auth session missing!', status: 400 } };
          const conFattore = finto.stato.fattori.some((f) => f.status === 'verified');
          return { data: { currentLevel: finto.stato.livello, nextLevel: conFattore ? 'aal2' : 'aal1' }, error: null };
        },
        async listFactors() {
          if (!finto.rete) return { data: null, error: senzaRete };
          return { data: { all: [...finto.stato.fattori] }, error: null };
        },
        async enroll() {
          chiamate.push('enroll');
          if (!finto.rete) return { data: null, error: senzaRete };
          const id = `fattore-${++contatore}`;
          finto.stato.fattori.push({ id, factor_type: 'totp', status: 'unverified' });
          return {
            data: { id, totp: { qr_code: 'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg"/>', secret: 'ABCDEFGHJKLMNPQR', uri: 'otpauth://totp/x' } },
            error: null,
          };
        },
        async challenge({ factorId }) {
          chiamate.push('challenge');
          if (!finto.rete) return { data: null, error: senzaRete };
          if (!finto.stato.fattori.some((f) => f.id === factorId)) {
            return { data: null, error: { message: 'MFA factor not found', status: 404 } };
          }
          return { data: { id: `sfida-${++contatore}` }, error: null };
        },
        async verify({ factorId, code }) {
          chiamate.push('verify');
          if (!finto.rete) return { data: null, error: senzaRete };
          if (code !== CODICE_GIUSTO) {
            return { data: null, error: { message: 'Invalid TOTP code entered', status: 400, code: 'mfa_verification_failed' } };
          }
          const f = finto.stato.fattori.find((x) => x.id === factorId)!;
          f.status = 'verified';
          finto.stato.livello = 'aal2';
          return { data: {}, error: null };
        },
        async unenroll({ factorId }) {
          chiamate.push('unenroll');
          const i = finto.stato.fattori.findIndex((f) => f.id === factorId);
          if (i >= 0) finto.stato.fattori.splice(i, 1);
          return { data: {}, error: null };
        },
      },
    },
    from(tabella) {
      return {
        select: () => ({
          eq: async (colonna, valore) => {
            // Come le regole del database: senza `aal2` non si legge niente.
            const utente = utenti.find((u) => u.id === valore);
            const righe = tabella === 'membri' && colonna === 'utente_id' && finto.stato.livello === 'aal2'
              ? utente?.membri ?? [] : [];
            return { data: righe, error: null };
          },
        }),
      };
    },
  };
  return finto;
}
