import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { StatoProblemaDati, type ProblemaDati } from '../auth/StatoProblemaDati';
import type { FiltroRete } from '../domain/rete';
import type { DataService, RiferimentoFonte } from './DataService';
import { ErroreNonAbilitato } from './supabase/errori';

const DataContext = createContext<DataService | null>(null);

/**
 * Cache dei risultati del servizio dati: tornando su una schermata i dati
 * ci sono già, così la lista ritrova subito la sua posizione.
 */
const cache = new Map<string, unknown>();
let versione = 0;
/** Cresce a ogni `invalidaDati`: una lettura partita prima non scrive più nella cache (dati di un altro utente). */
let generazione = 0;
/** Perché i dati non si vedono, se una lettura è fallita. */
let problema: ProblemaDati | undefined;
const ascoltatori = new Set<() => void>();
const avvisa = () => ascoltatori.forEach((f) => f());

/**
 * Da chiamare se i dati cambiano (anche uscita e cambio di utente): svuota la cache, toglie l'eventuale
 * messaggio d'errore e le schermate rileggono.
 */
export function invalidaDati() {
  cache.clear();
  versione++;
  generazione++;
  problema = undefined;
  avvisa();
}

/** Chi non è Membro di nessuna organizzazione non ha dati: è un caso a parte dal guasto. */
export function classificaErrore(errore: unknown): ProblemaDati {
  return errore instanceof ErroreNonAbilitato ? 'non-abilitato' : 'errore';
}

/**
 * Tiene il risultato di una lettura nella cache, oppure ne segnala il fallimento (le schermate lasciano il posto
 * al messaggio d'errore). Se nel frattempo i dati sono stati invalidati, il risultato si scarta.
 */
export function registraLettura<T>(chiave: string, lettura: Promise<T>, alRisultato: () => void = () => {}): void {
  const mia = generazione;
  lettura.then(
    (r) => {
      if (mia !== generazione) return;
      cache.set(chiave, r);
      alRisultato();
    },
    (errore: unknown) => {
      if (mia !== generazione) return;
      problema = classificaErrore(errore);
      avvisa();
    },
  );
}

/** Per i test: il problema in corso. */
export const problemaDati = () => problema;

const iscrivi = (f: () => void) => {
  ascoltatori.add(f);
  return () => { ascoltatori.delete(f); };
};

function useVersione() {
  return useSyncExternalStore(iscrivi, () => versione);
}

/**
 * Dà il servizio dati alle schermate. Se una lettura fallisce, al posto delle schermate c'è il messaggio
 * («Non riesco a caricare i dati» con Riprova, oppure «Account non abilitato»), con Esci se c'è un accesso.
 */
export function DataProvider({ service, onEsci, children }: { service: DataService; onEsci?: () => void; children: ReactNode }) {
  const guasto = useSyncExternalStore(iscrivi, () => problema);
  return (
    <DataContext.Provider value={service}>
      {guasto ? <StatoProblemaDati problema={guasto} onRiprova={invalidaDati} onEsci={onEsci} /> : children}
    </DataContext.Provider>
  );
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
    // `new Promise` cattura anche un errore lanciato subito, non solo uno arrivato dopo.
    registraLettura(chiave, new Promise<T>((ok) => ok(leggi(service))), () => {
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
  clubDelGirone: (competizioneId: string, gironeId?: string) => `club:${competizioneId}|${gironeId ?? ''}`,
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

export const useClubDelGirone = (competizioneId: string | null, gironeId?: string) =>
  useDati(competizioneId === null ? null : chiavi.clubDelGirone(competizioneId, gironeId),
    (s) => s.clubDelGirone(competizioneId!, gironeId));

export const useSchedaClub = (clubId: string | null) =>
  useDati(clubId === null ? null : chiavi.scheda(clubId), (s) => s.schedaClub(clubId!));

export const useFonte = (rif: RiferimentoFonte | null) =>
  useDati(rif === null ? null : chiavi.fonte(rif), (s) => s.fonte(rif!));
