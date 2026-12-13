import type { Stagione } from './types';

/** "2026-27" è una stagione valida; "2026/27" o "2026-2027" no. */
export function stagioneValida(s: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(s)) return false;
  const anno = Number(s.slice(0, 4));
  return (anno + 1) % 100 === Number(s.slice(5));
}

/** Vero se la stagione `s` cade tra `dalla` e `alla` (comprese). `alla` assente = ancora in corso. */
export function inStagione(s: Stagione, dalla: Stagione, alla?: Stagione): boolean {
  return dalla <= s && (alla === undefined || s <= alla);
}

/** La stagione precedente: "2026-27" → "2025-26". */
export function stagionePrecedente(s: Stagione): Stagione {
  const anno = Number(s.slice(0, 4)) - 1;
  return `${anno}-${String((anno + 1) % 100).padStart(2, '0')}`;
}

/** La stagione successiva: "2025-26" → "2026-27". */
export function stagioneSuccessiva(s: Stagione): Stagione {
  const anno = Number(s.slice(0, 4)) + 1;
  return `${anno}-${String((anno + 1) % 100).padStart(2, '0')}`;
}

/** Le stagioni da `dalla` ad `alla`, comprese. Vuoto se `alla` viene prima. */
export function stagioniTra(dalla: Stagione, alla: Stagione): Stagione[] {
  const tutte: Stagione[] = [];
  for (let s = dalla; s <= alla; s = stagioneSuccessiva(s)) tutte.push(s);
  return tutte;
}

/** Un incarico è in corso se copre la stagione `s` e non ha la data di fine. */
export function inCorso(i: { dalla: Stagione; alla?: Stagione; fine?: string }, s: Stagione): boolean {
  return !i.fine && inStagione(s, i.dalla, i.alla);
}

/**
 * La stagione a cui appartiene una data: dal 1 luglio al 30 giugno.
 * "2026-10-14" → "2026-27"; "2027-03-02" → "2026-27". Ritorna undefined se la data non è valida.
 */
export function stagioneDellaData(iso: string): Stagione | undefined {
  const m = /^(\d{4})-(\d{2})-\d{2}/.exec(iso);
  if (!m) return undefined;
  const mese = Number(m[2]);
  if (mese < 1 || mese > 12) return undefined;
  const anno = mese >= 7 ? Number(m[1]) : Number(m[1]) - 1;
  return `${anno}-${String((anno + 1) % 100).padStart(2, '0')}`;
}
