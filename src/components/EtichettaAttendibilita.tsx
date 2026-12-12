import { ETICHETTA_ATTENDIBILITA } from '../domain/etichette';
import type { Attendibilita } from '../domain/types';

/**
 * Etichetta di attendibilità. Accanto a un nome compare solo "Fonti discordanti", che è uno stato
 * (deciso il 12/12/2026); Alta e Media si vedono nel pannello Fonte (`sempre`).
 */
export function EtichettaAttendibilita({ attendibilita, sempre = false }: { attendibilita: Attendibilita; sempre?: boolean }) {
  if (attendibilita !== 'fonti-discordanti' && !sempre) return null;
  return <span className={`attendibilita ${attendibilita}`}>{ETICHETTA_ATTENDIBILITA[attendibilita]}</span>;
}
