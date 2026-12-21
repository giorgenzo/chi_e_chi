// Lettura completa delle tabelle. PostgREST dà al massimo 1000 righe per richiesta (il limite si può
// anche abbassare dal pannello): si legge a pagine e si confronta con il conteggio totale.
import { ErroreDati } from './errori';
import { CHIAVI, type NomeTabella, type RigheTabelle, type Tabelle } from './righe';

/** Quante righe si chiedono per volta. */
export const PAGINA = 1000;

interface Risposta {
  data: unknown[] | null;
  error: { message: string; code?: string } | null;
  count: number | null;
}

export interface Interrogazione {
  order(colonna: string): Interrogazione;
  range(da: number, a: number): PromiseLike<Risposta>;
}

/** La sola parte del client Supabase che il servizio usa. */
export interface ClientLettura {
  from(tabella: string): { select(colonne: '*', opzioni: { count: 'exact' }): Interrogazione };
}

/** Codice Postgres di «permesso negato»: succede senza login. */
const PERMESSO_NEGATO = '42501';

export async function leggiTabella<T extends NomeTabella>(client: ClientLettura, tabella: T): Promise<RigheTabelle[T][]> {
  const righe: unknown[] = [];
  for (;;) {
    let interrogazione = client.from(tabella).select('*', { count: 'exact' });
    for (const colonna of CHIAVI[tabella]) interrogazione = interrogazione.order(colonna);
    const { data, error, count } = await interrogazione.range(righe.length, righe.length + PAGINA - 1);
    if (error) {
      const motivo = error.code === PERMESSO_NEGATO ? 'Accesso negato' : 'Lettura fallita';
      throw new ErroreDati(`${motivo} (${tabella}): ${error.message}`, { cause: error });
    }
    if (!data || count === null) throw new ErroreDati(`Lettura fallita (${tabella}): risposta senza dati o conteggio.`);
    righe.push(...data);
    if (righe.length === count) return righe as RigheTabelle[T][];
    // Pagina vuota prima della fine, o più righe del totale: la tabella è cambiata durante la lettura.
    if (data.length === 0 || righe.length > count) {
      throw new ErroreDati(`Lettura incompleta (${tabella}): ${righe.length} righe su ${count}.`);
    }
  }
}

/**
 * Tutte le tabelle del servizio. Prima l'organizzazione: con le regole di accesso chi non è Membro
 * riceve liste vuote, non un errore.
 */
export async function leggiTutto(client: ClientLettura): Promise<Tabelle> {
  const organizzazioni = await leggiTabella(client, 'organizzazioni');
  if (organizzazioni.length === 0) {
    throw new ErroreDati('Accesso negato: questo utente non è Membro di nessuna organizzazione.');
  }
  if (organizzazioni.length > 1) {
    throw new ErroreDati('L’utente è Membro di più organizzazioni: l’app ne gestisce una sola.');
  }
  const altre = (Object.keys(CHIAVI) as NomeTabella[]).filter((t) => t !== 'organizzazioni');
  const lette = await Promise.all(altre.map(async (t) => [t, await leggiTabella(client, t)] as const));
  return { organizzazioni, ...Object.fromEntries(lette) } as Tabelle;
}
