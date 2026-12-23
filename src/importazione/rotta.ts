export const ROTTA_IMPORTA = '/importa';

/** Ciò che viaggia nella cronologia: se si arriva dalla coda, «vai alla coda» è un passo indietro. */
export interface StatoImporta {
  daCoda?: boolean;
}
