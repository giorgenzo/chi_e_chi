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
