/**
 * Numeri casuali ripetibili: stesso seme, stessa sequenza (algoritmo mulberry32).
 * Niente Math.random: il generatore deve dare sempre gli stessi dati.
 */
export interface Casuale {
  /** Numero tra 0 (compreso) e 1 (escluso). */
  numero(): number;
  /** Intero tra min e max, compresi. */
  intero(min: number, max: number): number;
  scegli<T>(elenco: readonly T[]): T;
  /** Copia mescolata (l'elenco originale non cambia). */
  mescola<T>(elenco: readonly T[]): T[];
}

export function creaCasuale(seme: number): Casuale {
  let a = seme >>> 0;
  const numero = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const intero = (min: number, max: number) => min + Math.floor(numero() * (max - min + 1));
  return {
    numero,
    intero,
    scegli: (elenco) => elenco[intero(0, elenco.length - 1)],
    mescola: (elenco) => {
      const copia = [...elenco];
      for (let i = copia.length - 1; i > 0; i--) {
        const j = intero(0, i);
        [copia[i], copia[j]] = [copia[j], copia[i]];
      }
      return copia;
    },
  };
}
