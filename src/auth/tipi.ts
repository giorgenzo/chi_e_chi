// La sola parte del client Supabase che accesso e 2FA usano: così si provano senza rete, con un client finto
// (clienteFinto.ts). Le forme sono un sottoinsieme di quelle della libreria.
import type { ClientLettura } from '../data/supabase/lettura';

export interface ErroreAuth {
  message: string;
  status?: number;
  code?: string;
  name?: string;
}

export interface Esito<T> {
  data: T | null;
  error: ErroreAuth | null;
}

export interface SessioneAuth {
  user: { id: string; email?: string | null };
}

export interface FattoreAuth {
  id: string;
  factor_type: string;
  status: string;
}

export interface ClienteAuth {
  auth: {
    getSession(): Promise<Esito<{ session: SessioneAuth | null }>>;
    signInWithPassword(credenziali: { email: string; password: string }): Promise<Esito<{ session: SessioneAuth | null }>>;
    signOut(): Promise<{ error: ErroreAuth | null }>;
    onAuthStateChange(
      ascolta: (evento: string, sessione: SessioneAuth | null) => void,
    ): { data: { subscription: { unsubscribe(): void } } };
    mfa: {
      getAuthenticatorAssuranceLevel(): Promise<Esito<{ currentLevel: string | null; nextLevel: string | null }>>;
      listFactors(): Promise<Esito<{ all: FattoreAuth[] }>>;
      enroll(parametri: { factorType: 'totp'; friendlyName?: string }): Promise<
        Esito<{ id: string; totp: { qr_code: string; secret: string; uri: string } }>
      >;
      challenge(parametri: { factorId: string }): Promise<Esito<{ id: string }>>;
      verify(parametri: { factorId: string; challengeId: string; code: string }): Promise<Esito<unknown>>;
      unenroll(parametri: { factorId: string }): Promise<Esito<unknown>>;
    };
  };
  /** Per leggere la propria riga di `membri`. */
  from(tabella: string): {
    select(colonne: string): { eq(colonna: string, valore: string): PromiseLike<Esito<Record<string, unknown>[]>> };
  };
}

/** Il client condiviso tra accesso e servizio dati: una sola sessione, salvata dalla libreria. */
export type ClienteSupabase = ClienteAuth & ClientLettura;
