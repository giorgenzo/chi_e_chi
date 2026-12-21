/** Lettura dei dati fallita o incompleta: nessun dato va mostrato. */
export class ErroreDati extends Error {
  constructor(messaggio: string, opzioni?: { cause?: unknown }) {
    super(messaggio, opzioni);
    this.name = 'ErroreDati';
  }
}
