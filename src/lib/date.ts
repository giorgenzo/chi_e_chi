const GIORNO = 24 * 60 * 60 * 1000;

function inizioGiorno(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** La data di `n` giorni fa (ISO). I dati della demo sono scritti così, per sembrare sempre aggiornati. */
export function giorniFa(n: number, ora = new Date()): string {
  const d = new Date(ora);
  d.setDate(d.getDate() - n);
  if (n > 0) d.setHours(10, 30, 0, 0);
  return d.toISOString();
}

/** "oggi", "ieri", "3 giorni fa", "2 settimane fa", "12 mar". */
export function tempoFa(iso: string, ora = new Date()): string {
  const d = new Date(iso);
  const giorni = Math.round((inizioGiorno(ora) - inizioGiorno(d)) / GIORNO);
  if (giorni <= 0) return 'oggi';
  if (giorni === 1) return 'ieri';
  if (giorni < 14) return `${giorni} giorni fa`;
  if (giorni < 60) return `${Math.floor(giorni / 7)} settimane fa`;
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}

/** "2026-12-07" → "07/12" (data della classifica). */
export function giornoMese(iso: string): string {
  const [, mese, giorno] = iso.slice(0, 10).split('-');
  return `${giorno}/${mese}`;
}

/** "2026-12-07" → "07/12/2026". */
export function dataEstesa(iso: string): string {
  const [anno, mese, giorno] = iso.slice(0, 10).split('-');
  return `${giorno}/${mese}/${anno}`;
}
