// Scelta dei selettori di Esplora (Paese ▸ Competizione ▸ Girone), ricordata sul telefono.
// Si ricorda l'ultima competizione di ogni paese e l'ultimo girone di ogni competizione:
// tornando a un paese si ritrova la competizione e il girone lasciati.
import type { Competizione, Girone, Paese } from '../../domain/types';
import { creaArchivio, type Archivio } from '../../store/archivio';

export interface SceltaEsplora {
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
    paeseId: typeof o.paeseId === 'string' ? o.paeseId : undefined,
    competizioni: mappa(o.competizioni),
    gironi: mappa(o.gironi),
  };
}

/** Il paese ricordato, se esiste ancora; altrimenti il primo. */
export function paeseScelto(s: SceltaEsplora, paesi: Paese[]): Paese | undefined {
  return paesi.find((p) => p.id === s.paeseId) ?? paesi[0];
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

export function conPaese(s: SceltaEsplora, paeseId: string): SceltaEsplora {
  return { ...s, paeseId };
}

export function conCompetizione(s: SceltaEsplora, paeseId: string, competizioneId: string): SceltaEsplora {
  return { ...s, paeseId, competizioni: { ...s.competizioni, [paeseId]: competizioneId } };
}

export function conGirone(s: SceltaEsplora, competizioneId: string, gironeId: string): SceltaEsplora {
  return { ...s, gironi: { ...s.gironi, [competizioneId]: gironeId } };
}
