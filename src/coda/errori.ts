// Gli errori della coda hanno un codice stabile (lo stesso che la funzione SQL mette in `detail`, «codice:...»)
// e una frase in italiano, senza testi tecnici.

export type CodiceErrore =
  | 'non-autorizzato'
  | 'proposta-non-trovata'
  | 'non-in-attesa'
  | 'da-verificare'
  | 'contenuto-non-valido'
  | 'fonte-mancante'
  | 'fonte-senza-indirizzo'
  | 'club-non-trovato'
  | 'ruolo-non-trovato'
  | 'persona-non-trovata'
  | 'incarico-non-trovato'
  | 'incarico-gia-concluso'
  | 'ruolo-occupato'
  | 'ruolo-con-titolare'
  | 'vacante-gia-presente'
  | 'rete'
  | 'sconosciuto';

const FRASI: Record<CodiceErrore, string> = {
  'non-autorizzato': 'Non hai il permesso di decidere sulle proposte.',
  'proposta-non-trovata': 'Questa proposta non esiste più.',
  'non-in-attesa': 'Questa proposta è già stata decisa.',
  'da-verificare': 'Prima di approvare scegli l’attendibilità: alta, media o fonti discordanti.',
  'contenuto-non-valido': 'La proposta ha dati che non tornano.',
  'fonte-mancante': 'La proposta non ha una fonte.',
  'fonte-senza-indirizzo': 'La fonte della proposta non ha un indirizzo.',
  'club-non-trovato': 'Il club della proposta non esiste.',
  'ruolo-non-trovato': 'Il ruolo della proposta non esiste.',
  'persona-non-trovata': 'La persona della proposta non esiste.',
  'incarico-non-trovato': 'L’incarico della proposta non esiste più.',
  'incarico-gia-concluso': 'L’incarico della proposta risulta già concluso.',
  'ruolo-occupato': 'Il ruolo è già occupato: proponi prima l’uscita.',
  'ruolo-con-titolare': 'Il ruolo ha ancora un titolare: proponi prima l’uscita.',
  'vacante-gia-presente': 'Il ruolo è già segnato come vacante.',
  rete: 'Non riesco a collegarmi. Controlla la connessione e riprova.',
  sconosciuto: 'Non sono riuscito a completare l’operazione. Riprova tra poco.',
};

export class ErroreCoda extends Error {
  readonly codice: CodiceErrore;
  /** Per «contenuto non valido»: che cosa non torna, già in italiano. */
  readonly dettaglio?: string;

  constructor(codice: CodiceErrore, dettaglio?: string, opzioni?: { cause?: unknown }) {
    super(dettaglio ?? FRASI[codice], opzioni);
    this.name = 'ErroreCoda';
    this.codice = codice;
    this.dettaglio = dettaglio;
  }
}

/** La frase da mostrare per un errore qualsiasi: mai il testo tecnico. */
export function frasePerErrore(errore: unknown): string {
  if (!(errore instanceof ErroreCoda)) return FRASI.sconosciuto;
  if (errore.codice === 'contenuto-non-valido' && errore.dettaglio) return errore.dettaglio;
  return FRASI[errore.codice];
}

interface ErrorePostgrest {
  message?: string;
  details?: string | null;
  code?: string;
}

const CODICI = new Set<string>(Object.keys(FRASI));

/** Dall'errore di PostgREST a quello della coda: il codice sta in `details` («codice:ruolo-occupato»). */
export function daErrorePostgrest(errore: ErrorePostgrest): ErroreCoda {
  const codice = /codice:([a-z-]+)/.exec(errore.details ?? '')?.[1];
  if (codice && CODICI.has(codice)) {
    // Per «contenuto non valido» il messaggio della funzione dice che cosa non torna: è già in italiano.
    return new ErroreCoda(codice as CodiceErrore, codice === 'contenuto-non-valido' ? errore.message : undefined, { cause: errore });
  }
  if (errore.code === '42501') return new ErroreCoda('non-autorizzato', undefined, { cause: errore });
  if (/fetch|network|timeout|offline/i.test(errore.message ?? '')) return new ErroreCoda('rete', undefined, { cause: errore });
  return new ErroreCoda('sconosciuto', undefined, { cause: errore });
}
