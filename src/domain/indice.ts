// I dati su cui calcolano Novità, Profilo, Rete e Confronto, con le ricerche per id già pronte.
// Non dice da dove arrivano i dati: la demo li passa dai file JSON, i test li scrivono a mano.
import type {
  Club, Competizione, Fonte, Girone, Incarico, Paese, Partecipazione, PeriodoDaCalciatore, Persona,
  Ruolo, RuoloVacante, Stagione,
} from './types';

export interface BaseDati {
  /** Stagione corrente. */
  stagione: Stagione;
  paesi: Paese[];
  competizioni: Competizione[];
  ruoli: Ruolo[];
  club: Club[];
  partecipazioni: Partecipazione[];
  persone: Persona[];
  fonti: Fonte[];
  incarichi: Incarico[];
  vacanti: RuoloVacante[];
  carriere: PeriodoDaCalciatore[];
}

/** Dove gioca un Club nella stagione corrente. */
export interface Collocazione {
  competizione: Competizione;
  girone?: Girone;
}

export interface Indice extends BaseDati {
  clubPerId: Map<string, Club>;
  personaPerId: Map<string, Persona>;
  ruoloPerId: Map<string, Ruolo>;
  fontePerId: Map<string, Fonte>;
  /** Assente = il Club non è nella demo (nessuna Partecipazione nella stagione corrente). */
  collocazione: (clubId: string) => Collocazione | undefined;
}

export function creaIndice(base: BaseDati): Indice {
  const perId = <T extends { id: string }>(v: T[]) => new Map(v.map((x) => [x.id, x]));
  const competizioni = perId(base.competizioni);
  const collocazioni = new Map<string, Collocazione>();
  for (const p of base.partecipazioni) {
    const competizione = p.stagione === base.stagione ? competizioni.get(p.competizioneId) : undefined;
    if (competizione) {
      collocazioni.set(p.clubId, { competizione, girone: competizione.gironi.find((g) => g.id === p.gironeId) });
    }
  }
  return {
    ...base,
    clubPerId: perId(base.club),
    personaPerId: perId(base.persone),
    ruoloPerId: perId(base.ruoli),
    fontePerId: perId(base.fonti),
    collocazione: (clubId) => collocazioni.get(clubId),
  };
}
