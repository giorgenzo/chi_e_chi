// Come si scrivono Rete e Confronto. Solo impaginazione: che cosa è in comune lo dice il servizio dati.
import { nomeCompleto } from '../../domain/etichette';
import type { VoceStorico } from '../../domain/profilo';
import type { ClubInComune, Come, ComuneRete } from '../../domain/rete';
import { stagioneSuccessiva } from '../../domain/stagioni';
import type { Club, Persona, Stagione } from '../../domain/types';
import { testoIncarico } from '../../lib/incarico';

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

/** "Direttore sportivo, Calciatore". */
export function ruoliDi(come: Come[]): string {
  return [...new Set(come.map((c) => (c.tipo === 'incarico' ? c.ruolo : 'Calciatore')))].join(', ');
}

/** Come si chiamano le due persone in una frase: il cognome, o il nome intero se i cognomi sono uguali. */
export function nomiBrevi(
  a: Pick<Persona, 'nome' | 'cognome'>, b: Pick<Persona, 'nome' | 'cognome'>, completi?: [string, string],
): [string, string] {
  if (a.cognome.trim().toLowerCase() !== b.cognome.trim().toLowerCase()) return [a.cognome, b.cognome];
  return completi ?? [nomeCompleto(a), nomeCompleto(b)];
}

export interface VoceComune {
  chiave: string;
  club: Club;
  stagioni: string;
  /** Ruoli della persona di partenza e dell'altra nel club (es. "Direttore sportivo"). */
  mio: string;
  suo: string;
}

/** Stesso club e stessi ruoli di entrambe in più stagioni = una riga sola. */
export function raggruppaComune(comune: ComuneRete[]): VoceComune[] {
  return raggruppa(comune, (c) => `${c.club.id}|${ruoliDi(c.mio)}|${ruoliDi(c.suo)}`)
    .map(({ chiave, prima, stagioni }) => ({
      chiave, club: prima.club, stagioni, mio: ruoliDi(prima.mio), suo: ruoliDi(prima.suo),
    }));
}

export type FraseCome =
  | { tipo: 'insieme'; testo: string }
  | { tipo: 'distinti'; mio: { nome: string; ruoli: string }; suo: { nome: string; ruoli: string } };

/**
 * Come le due persone erano nel club, senza «lui / l'altro»: «Compagni di squadra», «Entrambi: Allenatore»,
 * oppure ogni ruolo accanto al nome di chi lo aveva («Alfa: Direttore sportivo», «Epsilon: Allenatore»).
 */
export function fraseCome(v: Pick<VoceComune, 'mio' | 'suo'>, nomeMio: string, nomeSuo: string): FraseCome {
  if (v.mio === v.suo) return { tipo: 'insieme', testo: v.mio === 'Calciatore' ? 'Compagni di squadra' : `Entrambi: ${v.mio}` };
  return { tipo: 'distinti', mio: { nome: nomeMio, ruoli: v.mio }, suo: { nome: nomeSuo, ruoli: v.suo } };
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

/** La riga sotto il nome in Rete e Confronto; c'è sempre, anche senza incarichi. Distingue gli omonimi. */
export function testoIncaricoRete(voce: VoceStorico | undefined, oggi: boolean): string {
  return voce ? testoIncarico(voce, oggi) : 'Nessun incarico da dirigente o allenatore';
}

/** Come chiamare le due persone del confronto: se sono omonime, con un numero. */
export function nomiDelConfronto(a: Persona, b: Persona): [string, string] {
  const [na, nb] = [nomeCompleto(a), nomeCompleto(b)];
  return na === nb ? [`${na} (1)`, `${nb} (2)`] : [na, nb];
}
