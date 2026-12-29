// Logica pura della schermata Esplora: cosa mostrare, non come.
// Le zone e l'ordine arrivano già dal servizio dati; qui si preparano le card
// e si decide lo stato della lista (classifica, club senza classifica, girone non incluso, non disponibile).
import type { ClassificaGirone, RigaClassificaClub } from '../../data/DataService';
import { etichettaZona, TIPI_ZONA } from '../../domain/etichette';
import type { Club, Competizione, Girone, TipoZona } from '../../domain/types';

/** Ciò che serve a una card della lista. Senza classifica non ci sono posizione, punti né zona. */
export interface CardClub {
  club: Club;
  /** Solo nelle liste che la mostrano: Serie D e campionati fuori dall'Italia. */
  citta?: string;
  posizione?: number;
  punti?: number;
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

/** La città sta nella lista solo in Serie D e fuori dall'Italia. */
function conCitta(card: CardClub[], competizione: Pick<Competizione, 'id' | 'paeseId'>): CardClub[] {
  const mostra = competizione.id === 'serie-d' || competizione.paeseId !== 'it';
  return mostra ? card.map((c) => ({ ...c, citta: c.club.citta })) : card;
}

/** Testo per chi usa un lettore di schermo: "3°, Biellese, Biella, 26 punti, zona Playoff". */
export function descrizioneCard(c: CardClub): string {
  const parti = c.citta ? [c.club.nome, c.citta] : [c.club.nome];
  if (c.posizione !== undefined) parti.unshift(`${c.posizione}°`);
  if (c.punti !== undefined) parti.push(`${c.punti} ${c.punti === 1 ? 'punto' : 'punti'}`);
  if (c.zona) parti.push(`zona ${c.zona.etichetta}`);
  return parti.join(', ');
}

export type StatoLista =
  | { tipo: 'caricamento' }
  | { tipo: 'non-incluso'; testo: string }
  | { tipo: 'non-disponibile'; testo: string }
  | { tipo: 'vuota'; testo: string }
  | { tipo: 'classifica'; classifica: ClassificaGirone; card: CardClub[] }
  | { tipo: 'senza-classifica'; testo: string; card: CardClub[] };

/** "Girone non incluso. Disponibile: Girone A." */
export function testoGironeNonIncluso(competizione: Pick<Competizione, 'gironi'>): string {
  const inclusi = competizione.gironi.filter((g) => g.incluso).map((g) => g.nome);
  if (inclusi.length === 0) return 'Girone non incluso.';
  return `Girone non incluso. ${inclusi.length === 1 ? 'Disponibile' : 'Disponibili'}: ${inclusi.join(', ')}.`;
}

/**
 * Cosa mostra la lista sotto i selettori.
 * - `pronta`: la richiesta della classifica è conclusa (anche senza risultato).
 * - `club`: i club del girone in ordine alfabetico, letti solo se la classifica manca;
 *   `clubPronti`: anche quella richiesta è conclusa.
 */
export function statoLista(a: {
  competizione?: Competizione;
  girone?: Girone;
  classifica?: ClassificaGirone;
  pronta: boolean;
  club?: Club[];
  clubPronti: boolean;
}): StatoLista {
  if (!a.competizione) return { tipo: 'caricamento' };
  if (a.girone && !a.girone.incluso) return { tipo: 'non-incluso', testo: testoGironeNonIncluso(a.competizione) };
  if (a.classifica) {
    const card = conCitta(cardDellaClassifica(a.classifica), a.competizione);
    return card.length > 0
      ? { tipo: 'classifica', classifica: a.classifica, card }
      : { tipo: 'vuota', testo: 'Nessun club in classifica.' };
  }
  // La scritta aspetta anche i club: se no comparirebbe per un attimo senza la lista.
  if (!a.pronta || !a.clubPronti) return { tipo: 'caricamento' };
  if (a.club?.length) {
    const card = conCitta(a.club.map((club) => ({ club })), a.competizione);
    return { tipo: 'senza-classifica', testo: 'Classifica non disponibile', card };
  }
  return { tipo: 'non-disponibile', testo: 'Classifica non disponibile.' };
}
