// Logica pura della schermata Esplora: cosa mostrare, non come.
// Le zone e l'ordine arrivano già dal servizio dati; qui si preparano le card
// e si decide lo stato della lista (classifica, girone non incluso, non disponibile).
import type { ClassificaGirone, RigaClassificaClub } from '../../data/DataService';
import { etichettaZona, TIPI_ZONA } from '../../domain/etichette';
import type { Club, Competizione, Girone, TipoZona } from '../../domain/types';

/** Ciò che serve a una card della lista. */
export interface CardClub {
  club: Club;
  posizione: number;
  punti: number;
  /** Solo i 4 tipi ammessi, con il nome a schermo della competizione ("Playout", "Spareggio"). */
  zona?: { tipo: TipoZona; etichetta: string };
}

/** La zona da mostrare: solo i 4 tipi; qualunque altra fascia (es. europea) non compare. */
export function zonaDellaCard(r: Pick<RigaClassificaClub, 'zona'>): CardClub['zona'] {
  const z = r.zona;
  if (!z || !TIPI_ZONA.includes(z.tipo)) return undefined;
  return { tipo: z.tipo, etichetta: etichettaZona(z) };
}

/** Le card in ordine di classifica (a pari posizione resta l'ordine della fonte). */
export function cardDellaClassifica(k: Pick<ClassificaGirone, 'righe'>): CardClub[] {
  return k.righe
    .map((r, i) => ({ r, i }))
    .sort((a, b) => a.r.posizione - b.r.posizione || a.i - b.i)
    .map(({ r }) => ({ club: r.club, posizione: r.posizione, punti: r.punti, zona: zonaDellaCard(r) }));
}

/** Testo per chi usa un lettore di schermo: "3°, Biellese, Biella, 26 punti, zona Playoff". */
export function descrizioneCard(c: CardClub): string {
  const parti = [`${c.posizione}°`, c.club.nome, c.club.citta, `${c.punti} ${c.punti === 1 ? 'punto' : 'punti'}`];
  if (c.zona) parti.push(`zona ${c.zona.etichetta}`);
  return parti.join(', ');
}

export type StatoLista =
  | { tipo: 'caricamento' }
  | { tipo: 'non-incluso'; testo: string }
  | { tipo: 'non-disponibile'; testo: string }
  | { tipo: 'vuota'; testo: string }
  | { tipo: 'classifica'; classifica: ClassificaGirone; card: CardClub[] };

/** "Girone non incluso. Disponibile: Girone A." */
export function testoGironeNonIncluso(competizione: Pick<Competizione, 'gironi'>): string {
  const inclusi = competizione.gironi.filter((g) => g.incluso).map((g) => g.nome);
  if (inclusi.length === 0) return 'Girone non incluso.';
  return `Girone non incluso. ${inclusi.length === 1 ? 'Disponibile' : 'Disponibili'}: ${inclusi.join(', ')}.`;
}

/**
 * Cosa mostra la lista sotto i selettori.
 * - `pronta`: la richiesta della classifica è conclusa (anche senza risultato).
 */
export function statoLista(a: {
  competizione?: Competizione;
  girone?: Girone;
  classifica?: ClassificaGirone;
  pronta: boolean;
}): StatoLista {
  if (!a.competizione) return { tipo: 'caricamento' };
  if (a.girone && !a.girone.incluso) return { tipo: 'non-incluso', testo: testoGironeNonIncluso(a.competizione) };
  if (a.classifica) {
    const card = cardDellaClassifica(a.classifica);
    return card.length > 0
      ? { tipo: 'classifica', classifica: a.classifica, card }
      : { tipo: 'vuota', testo: 'Nessun club in classifica.' };
  }
  if (a.pronta) return { tipo: 'non-disponibile', testo: 'Classifica non disponibile.' };
  return { tipo: 'caricamento' };
}
