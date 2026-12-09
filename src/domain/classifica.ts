import type { Competizione, Girone, Zona } from './types';

/** Le zone che valgono per un girone: le sue, se le ha, altrimenti quelle della Competizione. */
export function zoneDi(c: Pick<Competizione, 'zone'>, g?: Pick<Girone, 'zone'>): Zona[] {
  return g?.zone ?? c.zone;
}

/** La zona in cui cade una posizione, se c'è. */
export function zonaPer(posizione: number, zone: Zona[]): Zona | undefined {
  return zone.find((z) => posizione >= z.da && posizione <= z.a);
}
