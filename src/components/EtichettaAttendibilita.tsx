import { ETICHETTA_ATTENDIBILITA } from '../domain/etichette';
import type { Attendibilita } from '../domain/types';

/**
 * Etichetta di attendibilità. Accanto a un nome compare solo se non è Alta (IPOTESI su D2);
 * nel pannello Fonte si mostra sempre (`sempre`).
 */
export function EtichettaAttendibilita({ attendibilita, sempre = false }: { attendibilita: Attendibilita; sempre?: boolean }) {
  if (attendibilita === 'alta' && !sempre) return null;
  return <span className={`attendibilita ${attendibilita}`}>{ETICHETTA_ATTENDIBILITA[attendibilita]}</span>;
}
