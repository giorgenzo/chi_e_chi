// La coda per le schermate. Esiste solo con l'accesso (modalità Supabase): nella demo il contesto è vuoto e né
// l'ingresso né la rotta compaiono.
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useAccount } from '../auth/contestoAccount';
import { invalidaDati } from '../data/dati';
import { CodaSupabase, type ClienteCoda } from './codaSupabase';
import type { ServizioCoda } from './servizio';
import { StatoCoda, type StatoVista } from './StatoCoda';

/** Esportato per i test, che mettono una coda già pronta; l'app usa `CodaProvider`. */
export const CodaContext = createContext<StatoCoda | null>(null);

const NIENTE = { iscrivi: () => () => {}, leggi: (): StatoVista | undefined => undefined };

/** Lo stato condiviso della coda e il suo controllo; `null` nella demo. */
export function useCoda(): { coda: StatoCoda; stato: StatoVista } | null {
  const coda = useContext(CodaContext);
  const stato = useSyncExternalStore(coda?.iscrivi ?? NIENTE.iscrivi, coda?.leggi ?? NIENTE.leggi);
  return coda && stato ? { coda, stato } : null;
}

/**
 * Dà la coda alle schermate. Legge il ruolo dell'utente una volta: solo un Admin la vede (e solo allora si chiede il
 * numero delle proposte in attesa). Dopo un'approvazione chiama `invalidaDati`, così le altre schermate rileggono.
 */
export function CodaProvider({ servizio, children }: { servizio: ServizioCoda; children: ReactNode }) {
  const coda = useMemo(() => new StatoCoda(servizio, invalidaDati), [servizio]);
  const leggiRuolo = useAccount()?.leggiRuolo;

  useEffect(() => {
    let vivo = true;
    if (!leggiRuolo) return;
    leggiRuolo().then(
      (ruolo) => { if (vivo) void coda.impostaRuolo(ruolo ?? null); },
      () => { if (vivo) void coda.impostaRuolo(null); },
    );
    return () => { vivo = false; };
  }, [coda, leggiRuolo]);

  return <CodaContext.Provider value={coda}>{children}</CodaContext.Provider>;
}

/** La coda su Supabase, sul client dell'accesso (lo stesso del servizio dati). */
export function CodaConAccesso({ client, children }: { client: unknown; children: ReactNode }) {
  // Il client della libreria ha tipi molto più larghi di ciò che la coda usa (come in data/supabase/client.ts).
  const servizio = useMemo(() => new CodaSupabase(client as ClienteCoda), [client]);
  return <CodaProvider servizio={servizio}>{children}</CodaProvider>;
}
