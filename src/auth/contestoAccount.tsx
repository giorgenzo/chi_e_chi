import { createContext, useContext } from 'react';

export type RuoloMembro = 'admin' | 'collaboratore';

/** Ciò che serve alla schermata Account. Esiste solo con l'accesso (modalità Supabase): nella demo è assente. */
export interface DatiAccount {
  email: string;
  esci: () => void;
  /** Il ruolo dalla propria riga di `membri`; `undefined` se non si riesce a leggere. */
  leggiRuolo: () => Promise<RuoloMembro | undefined>;
}

export const AccountContext = createContext<DatiAccount | null>(null);

/** `null` nella demo: App.tsx usa questo per non mostrare né la rotta né il punto d'ingresso. */
export const useAccount = () => useContext(AccountContext);

export const ETICHETTA_RUOLO: Record<RuoloMembro, string> = { admin: 'Admin', collaboratore: 'Collaboratore' };

/** Il ruolo di un utente dalla sua riga attiva in `membri` (con più righe, Admin prima). */
export function ruoloDaRighe(righe: Record<string, unknown>[] | null | undefined): RuoloMembro | undefined {
  const ruoli = (righe ?? []).filter((r) => r.stato === 'attivo').map((r) => r.ruolo);
  if (ruoli.includes('admin')) return 'admin';
  if (ruoli.includes('collaboratore')) return 'collaboratore';
  return undefined;
}
