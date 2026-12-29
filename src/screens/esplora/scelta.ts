// Scelta di Esplora, ricordata sul telefono: Italia o Europa; in Italia Competizione ▸ Girone,
// in Europa il campionato aperto (o l'elenco). Si ricorda l'ultima competizione di ogni paese
// e l'ultimo girone di ogni competizione: tornando si ritrovano.
import type { Competizione, Girone } from '../../domain/types';
import { creaArchivio, type Archivio } from '../../store/archivio';
import { ID_ITALIA, type Campionato } from './europa';

export type Voce = 'italia' | 'europa';

export interface SceltaEsplora {
  voce?: Voce;
  /** Europa: il campionato aperto (id della Competizione); `null` = si era nell'elenco. */
  campionato?: string | null;
  /** Solo nella memoria di prima (Paese ▸ Competizione ▸ Girone): il paese scelto allora. Si legge, non si scrive. */
  paeseId?: string;
  /** Ultima competizione scelta in ogni paese: paeseId → competizioneId. */
  competizioni?: Record<string, string>;
  /** Ultimo girone scelto in ogni competizione: competizioneId → gironeId. */
  gironi?: Record<string, string>;
}

/** Chiave nel localStorage (con il prefisso dell'archivio: "chiechi:esplora:scelta"). */
export const CHIAVE_SCELTA = 'esplora:scelta';

/** Archivio della scelta. Letture e scritture protette dall'archivio (try/catch). */
export function creaMemoriaScelta(chiave = CHIAVE_SCELTA): Archivio<SceltaEsplora> {
  return creaArchivio<SceltaEsplora>(chiave, () => ({}));
}

/** Un valore letto dal telefono può essere vecchio o rovinato: si tiene solo ciò che ha la forma giusta. */
export function pulisciScelta(v: unknown): SceltaEsplora {
  if (!v || typeof v !== 'object') return {};
  const o = v as Record<string, unknown>;
  const mappa = (x: unknown): Record<string, string> | undefined => {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined;
    const voci = Object.entries(x).filter((e): e is [string, string] => typeof e[1] === 'string');
    return voci.length ? Object.fromEntries(voci) : undefined;
  };
  return {
    voce: o.voce === 'italia' || o.voce === 'europa' ? o.voce : undefined,
    campionato: typeof o.campionato === 'string' || o.campionato === null ? o.campionato : undefined,
    paeseId: typeof o.paeseId === 'string' ? o.paeseId : undefined,
    competizioni: mappa(o.competizioni),
    gironi: mappa(o.gironi),
  };
}

/** L'ultima voce tra Italia ed Europa; chi aveva scelto un paese estero con i selettori di prima è in Europa. */
export function voceScelta(s: SceltaEsplora): Voce {
  return s.voce ?? (s.paeseId !== undefined && s.paeseId !== ID_ITALIA ? 'europa' : 'italia');
}

/**
 * Il campionato aperto in Europa; assente = si vede l'elenco (anche se quello ricordato non esiste più).
 * Con la memoria di prima: il campionato del paese estero scelto allora.
 */
export function campionatoAperto(s: SceltaEsplora, campionati: Campionato[]): Campionato | undefined {
  if (s.campionato !== undefined) return campionati.find((c) => c.competizione.id === s.campionato);
  const delPaese = campionati.filter((c) => c.paese.id === s.paeseId);
  const id = s.paeseId === undefined ? undefined : s.competizioni?.[s.paeseId];
  return delPaese.find((c) => c.competizione.id === id) ?? delPaese[0];
}

/** La competizione ricordata per il paese, se esiste ancora; altrimenti la più alta. */
export function competizioneScelta(s: SceltaEsplora, paeseId: string, competizioni: Competizione[]): Competizione | undefined {
  const id = s.competizioni?.[paeseId];
  return competizioni.find((c) => c.id === id) ?? competizioni[0];
}

/**
 * Il girone ricordato per la competizione (anche se non incluso: è una scelta dell'utente);
 * altrimenti il primo incluso. Nessun girone per le competizioni a girone unico.
 */
export function gironeScelto(s: SceltaEsplora, competizione: Competizione): Girone | undefined {
  if (competizione.gironi.length === 0) return undefined;
  const id = s.gironi?.[competizione.id];
  return competizione.gironi.find((g) => g.id === id)
    ?? competizione.gironi.find((g) => g.incluso)
    ?? competizione.gironi[0];
}

export function conVoce(s: SceltaEsplora, voce: Voce): SceltaEsplora {
  return { ...s, voce };
}

/** `null` = l'elenco dei campionati. */
export function conCampionato(s: SceltaEsplora, campionato: string | null): SceltaEsplora {
  return { ...s, campionato };
}

export function conCompetizione(s: SceltaEsplora, paeseId: string, competizioneId: string): SceltaEsplora {
  return { ...s, competizioni: { ...s.competizioni, [paeseId]: competizioneId } };
}

export function conGirone(s: SceltaEsplora, competizioneId: string, gironeId: string): SceltaEsplora {
  return { ...s, gironi: { ...s.gironi, [competizioneId]: gironeId } };
}
