import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { FiltroRete } from '../domain/rete';
import type { DataService, RiferimentoFonte } from './DataService';

const DataContext = createContext<DataService | null>(null);

/**
 * Cache dei risultati del servizio dati: tornando su una schermata i dati
 * ci sono già, così la lista ritrova subito la sua posizione.
 */
const cache = new Map<string, unknown>();
let versione = 0;
const ascoltatori = new Set<() => void>();

/** Da chiamare se i dati cambiano: le schermate li rileggono. */
export function invalidaDati() {
  cache.clear();
  versione++;
  ascoltatori.forEach((f) => f());
}

function useVersione() {
  return useSyncExternalStore(
    (f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); },
    () => versione,
  );
}

export function DataProvider({ service, children }: { service: DataService; children: ReactNode }) {
  return <DataContext.Provider value={service}>{children}</DataContext.Provider>;
}

export function useDataService(): DataService {
  const s = useContext(DataContext);
  if (!s) throw new Error('DataProvider mancante');
  return s;
}

/**
 * Legge un dato dal servizio. `chiave` identifica la richiesta nella cache;
 * con `null` non legge nulla (utile quando manca ancora un parametro).
 * Restituisce `undefined` finché il dato non è arrivato.
 */
export function useDati<T>(chiave: string | null, leggi: (s: DataService) => Promise<T>): T | undefined {
  const service = useDataService();
  const v = useVersione();
  const [, setTick] = useState(0);
  const valore = chiave === null ? undefined : (cache.get(chiave) as T | undefined);

  useEffect(() => {
    if (chiave === null || cache.has(chiave)) return;
    let vivo = true;
    leggi(service).then((r) => {
      cache.set(chiave, r);
      if (vivo) setTick((t) => t + 1);
    });
    return () => { vivo = false; };
    // `leggi` cambia a ogni render: conta solo la chiave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chiave, service, v]);

  return valore;
}

/** Vero se la richiesta è già conclusa (anche con risultato `undefined`, es. club inesistente). */
export function datiPronti(chiave: string | null): boolean {
  return chiave !== null && cache.has(chiave);
}

// Letture comuni, con chiavi di cache condivise tra le schermate.
export const chiavi = {
  paesi: () => 'paesi',
  competizioni: (paeseId: string) => `competizioni:${paeseId}`,
  classifica: (competizioneId: string, gironeId?: string) => `classifica:${competizioneId}|${gironeId ?? ''}`,
  scheda: (clubId: string) => `scheda:${clubId}`,
  fonte: (rif: RiferimentoFonte) => `fonte:${rif.tipo}:${rif.id}`,
  profilo: (personaId: string) => `profilo:${personaId}`,
  rete: (personaId: string, filtro: FiltroRete) => `rete:${personaId}:${filtro}`,
  confronto: (aId: string, bId: string) => `confronto:${aId}:${bId}`,
};

export const usePaesi = () => useDati(chiavi.paesi(), (s) => s.paesi());

export const useCompetizioni = (paeseId: string | null) =>
  useDati(paeseId === null ? null : chiavi.competizioni(paeseId), (s) => s.competizioni(paeseId!));

export const useClassifica = (competizioneId: string | null, gironeId?: string) =>
  useDati(competizioneId === null ? null : chiavi.classifica(competizioneId, gironeId),
    (s) => s.classifica(competizioneId!, gironeId));

export const useSchedaClub = (clubId: string | null) =>
  useDati(clubId === null ? null : chiavi.scheda(clubId), (s) => s.schedaClub(clubId!));

export const useFonte = (rif: RiferimentoFonte | null) =>
  useDati(rif === null ? null : chiavi.fonte(rif), (s) => s.fonte(rif!));
