// Testi del Profilo persona, senza React: si provano nei test senza disegnare la schermata.
import type { ProfiloPersona } from '../../data/DataService';
import type { VoceStorico } from '../../domain/profilo';
import type { DataIso, Stagione } from '../../domain/types';
import { dataEstesa } from '../../lib/date';
import { testoIncarico, ultimaStagione } from '../../lib/incarico';

/** "dal 2024-25" (in corso), "2024-25", "2019-20 – 2021-22". */
export function testoStagioni(v: { dalla: Stagione; alla?: Stagione; fine?: DataIso }): string {
  const ultima = ultimaStagione(v);
  if (!ultima) return `dal ${v.dalla}`;
  return ultima === v.dalla ? v.dalla : `${v.dalla} – ${ultima}`;
}

/** La data esatta, solo se la fonte la riporta: di fine se l'incarico è concluso, di inizio se è in corso. */
export function testoData(v: VoceStorico): string | undefined {
  if (v.fine) return `Fino al ${dataEstesa(v.fine)}`;
  if (!v.alla && v.inizio) return `In carica dal ${dataEstesa(v.inizio)}`;
  return undefined;
}

/** La riga sotto il nome: l'incarico di oggi, altrimenti l'ultimo. Assente per chi è stato solo calciatore. */
export function testoSituazione(p: Pick<ProfiloPersona, 'attuale' | 'ultimo'>): string | undefined {
  const voce = p.attuale ?? p.ultimo;
  return voce && testoIncarico(voce, !!p.attuale);
}

/** "34 persone collegate", "1 persona collegata". */
export function testoCollegati(totale: number): string {
  return totale === 1 ? '1 persona collegata' : `${totale} persone collegate`;
}
