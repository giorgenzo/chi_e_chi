export const ROTTA_AGGIUNGI = '/aggiungi';

/** Ciò che viaggia nella cronologia: ogni passo del modulo è una pagina, così il tasto Indietro torna di un passo. */
export interface StatoAggiungi {
  passo?: number;
  /** Quante pagine del modulo ci sono prima di questa. */
  n?: number;
  /** Si arriva dalla coda: «vai alla coda» è un passo indietro. */
  daCoda?: boolean;
}
