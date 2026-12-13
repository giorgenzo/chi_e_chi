// Come si scrivono Rete e Confronto. Solo impaginazione: che cosa è in comune lo dice il servizio dati.
import { nomeCompleto } from '../../domain/etichette';
import type { VoceStorico } from '../../domain/profilo';
import type { ClubInComune, Come, ComuneRete } from '../../domain/rete';
import { stagioneDellaData, stagioneSuccessiva } from '../../domain/stagioni';
import type { Club, Persona, Stagione } from '../../domain/types';

/** Le stagioni di fila diventano un intervallo: "2019-20 – 2021-22, 2024-25". */
export function testoStagioni(stagioni: Stagione[]): string {
  const tratti: [Stagione, Stagione][] = [];
  for (const s of [...new Set(stagioni)].sort()) {
    const ultimo = tratti[tratti.length - 1];
    if (ultimo && stagioneSuccessiva(ultimo[1]) === s) ultimo[1] = s;
    else tratti.push([s, s]);
  }
  return tratti.map(([da, a]) => (da === a ? da : `${da} – ${a}`)).join(', ');
}

/** Una voce per ogni gruppo con la stessa chiave, con le sue stagioni; resta l'ordine di arrivo. */
function raggruppa<T extends { stagione: Stagione }>(voci: T[], chiaveDi: (v: T) => string) {
  const gruppi = new Map<string, T[]>();
  for (const v of voci) {
    const chiave = chiaveDi(v);
    gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), v]);
  }
  return [...gruppi].map(([chiave, g]) => ({ chiave, prima: g[0], stagioni: testoStagioni(g.map((v) => v.stagione)) }));
}

export interface VoceComune {
  chiave: string;
  club: Club;
  stagioni: string;
  come: string;
}

/** Stesso club e stesso "come" in più stagioni = una riga sola. */
export function raggruppaComune(comune: ComuneRete[]): VoceComune[] {
  return raggruppa(comune, (c) => `${c.club.id}|${c.come}`)
    .map(({ chiave, prima, stagioni }) => ({ chiave, club: prima.club, come: prima.come, stagioni }));
}

/** "Direttore sportivo, Calciatore". */
export function ruoliDi(come: Come[]): string {
  return [...new Set(come.map((c) => (c.tipo === 'incarico' ? c.ruolo : 'Calciatore')))].join(', ');
}

export interface VoceClubInComune {
  chiave: string;
  club: Club;
  stagioni: string;
  /** Ruoli della prima e della seconda persona. */
  a: string;
  b: string;
}

/** Stesso club con gli stessi ruoli di entrambe in più stagioni = una voce sola. */
export function raggruppaClubInComune(inComune: ClubInComune[]): VoceClubInComune[] {
  return raggruppa(inComune, (c) => `${c.club.id}|${ruoliDi(c.a)}|${ruoliDi(c.b)}`)
    .map(({ chiave, prima, stagioni }) => ({
      chiave, club: prima.club, stagioni, a: ruoliDi(prima.a), b: ruoliDi(prima.b),
    }));
}

/** "Oggi: Direttore sportivo · Novara" o "Ultimo incarico: Allenatore · Trento (2024-25)". Distingue gli omonimi. */
export function testoIncarico(voce: VoceStorico | undefined, oggi: boolean): string {
  if (!voce) return 'Nessun incarico da dirigente o allenatore';
  const chiCosa = `${voce.ruolo} · ${voce.club.nome}`;
  if (oggi) return `Oggi: ${chiCosa}`;
  const stagione = voce.alla ?? (voce.fine && stagioneDellaData(voce.fine)) ?? voce.dalla;
  return `Ultimo incarico: ${chiCosa} (${stagione})`;
}

/** Come chiamare le due persone del confronto: se sono omonime, con un numero. */
export function nomiDelConfronto(a: Persona, b: Persona): [string, string] {
  const [na, nb] = [nomeCompleto(a), nomeCompleto(b)];
  return na === nb ? [`${na} (1)`, `${nb} (2)`] : [na, nb];
}
