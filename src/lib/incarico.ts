// Come si scrive un incarico in una riga: lo stesso testo in Profilo, Rete e Confronto.
import type { VoceStorico } from '../domain/profilo';
import { stagioneDellaData } from '../domain/stagioni';
import type { DataIso, Stagione } from '../domain/types';

/**
 * L'ultima stagione di un Incarico: `alla` o, per un incarico concluso che non la riporta,
 * quella della data di fine. Assente = ancora in corso.
 */
export function ultimaStagione(v: { alla?: Stagione; fine?: DataIso }): Stagione | undefined {
  return v.alla ?? (v.fine ? stagioneDellaData(v.fine) : undefined);
}

/** "Oggi: Direttore sportivo · Novara" o "Ultimo incarico: Allenatore · Trento (2024-25)". */
export function testoIncarico(voce: VoceStorico, oggi: boolean): string {
  const chiCosa = `${voce.ruolo} · ${voce.club.nome}`;
  return oggi ? `Oggi: ${chiCosa}` : `Ultimo incarico: ${chiCosa} (${ultimaStagione(voce) ?? voce.dalla})`;
}
