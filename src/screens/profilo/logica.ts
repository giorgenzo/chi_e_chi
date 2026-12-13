// Testi del Profilo persona, senza React: si provano nei test senza disegnare la schermata.
import type { ProfiloPersona } from '../../data/DataService';
import type { VoceStorico } from '../../domain/profilo';
import { stagioneDellaData } from '../../domain/stagioni';
import type { DataIso, Stagione } from '../../domain/types';
import { dataEstesa } from '../../lib/date';

/**
 * L'ultima stagione di un Incarico: `alla` o, per un incarico concluso che non la riporta,
 * quella della data di fine. Assente = ancora in corso.
 */
export function ultimaStagione(v: { alla?: Stagione; fine?: DataIso }): Stagione | undefined {
  return v.alla ?? (v.fine ? stagioneDellaData(v.fine) : undefined);
}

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

/**
 * La riga sotto il nome: "Oggi: Direttore sportivo · Novara" oppure
 * "Ultimo incarico: Allenatore prima squadra · Trento (2024-25)". Assente per chi è stato solo calciatore.
 */
export function testoSituazione(p: Pick<ProfiloPersona, 'attuale' | 'ultimo'>): string | undefined {
  if (p.attuale) return `Oggi: ${p.attuale.ruolo} · ${p.attuale.club.nome}`;
  if (!p.ultimo) return undefined;
  return `Ultimo incarico: ${p.ultimo.ruolo} · ${p.ultimo.club.nome} (${ultimaStagione(p.ultimo) ?? p.ultimo.dalla})`;
}

/** "34 persone collegate", "1 persona collegata". */
export function testoCollegati(totale: number): string {
  return totale === 1 ? '1 persona collegata' : `${totale} persone collegate`;
}
