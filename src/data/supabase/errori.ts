/** Lettura dei dati fallita o incompleta: nessun dato va mostrato. */
export class ErroreDati extends Error {
  constructor(messaggio: string, opzioni?: { cause?: unknown }) {
    super(messaggio, opzioni);
    this.name = 'ErroreDati';
  }
}

/** L'utente ha fatto l'accesso ma non è Membro attivo di nessuna organizzazione: il database non gli dà niente. */
export class ErroreNonAbilitato extends ErroreDati {
  constructor() {
    super('Accesso negato: questo utente non è Membro di nessuna organizzazione.');
    this.name = 'ErroreNonAbilitato';
  }
}
