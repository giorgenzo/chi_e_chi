// Solo per i test: un client Supabase in memoria con le sole tabelle e chiamate che la coda usa.
import type { ClienteCoda, Aggiornamento, InterrogazioneCoda } from './codaSupabase';
import type { RigaProposta } from './tipi';

type Riga = Record<string, unknown>;
type Risposta = { data: unknown; error: { message: string; details?: string | null; code?: string } | null };

export interface ClienteCodaFinto extends ClienteCoda {
  tabelle: Record<string, Riga[]>;
  /** Le richieste di lettura, nell'ordine: tabella e filtri. */
  letture: { tabella: string; filtri: [string, string][] }[];
  /** Gli aggiornamenti: tabella, valori, filtri. Nel catalogo il client non scrive mai: qui si vede. */
  aggiornamenti: { tabella: string; valori: Riga; filtri: [string, string][] }[];
  chiamateRpc: { nome: string; argomenti: Record<string, unknown> }[];
  /** Cosa risponde `rpc`; senza, va a buon fine. */
  rispostaRpc?: (nome: string, argomenti: Record<string, unknown>) => Risposta;
  /** Un errore da dare a ogni lettura di una tabella. */
  erroreLettura?: (tabella: string) => { message: string; code?: string } | undefined;
}

export function clienteCodaFinto(tabelle: Record<string, Riga[]> & { proposte: (RigaProposta | Riga)[] }): ClienteCodaFinto {
  const finto: ClienteCodaFinto = {
    tabelle: tabelle as Record<string, Riga[]>,
    letture: [],
    aggiornamenti: [],
    chiamateRpc: [],
    from(tabella) {
      return {
        select: () => {
          const filtri: [string, string][] = [];
          const interrogazione: InterrogazioneCoda = {
            eq(colonna, valore) { filtri.push([colonna, valore]); return interrogazione; },
            order() { return interrogazione; },
            async range(da, a) {
              finto.letture.push({ tabella, filtri: [...filtri] });
              const guasto = finto.erroreLettura?.(tabella);
              if (guasto) return { data: null, error: guasto, count: null };
              const righe = (finto.tabelle[tabella] ?? []).filter((r) => filtri.every(([c, v]) => r[c] === v));
              return { data: structuredClone(righe.slice(da, a + 1)), error: null, count: righe.length };
            },
          };
          return interrogazione;
        },
        update: (valori) => {
          const filtri: [string, string][] = [];
          const aggiornamento: Aggiornamento = {
            eq(colonna, valore) { filtri.push([colonna, valore]); return aggiornamento; },
            async select() {
              finto.aggiornamenti.push({ tabella, valori, filtri: [...filtri] });
              const toccate = (finto.tabelle[tabella] ?? []).filter((r) => filtri.every(([c, v]) => r[c] === v));
              toccate.forEach((r) => Object.assign(r, valori));
              return { data: toccate.map((r) => ({ id: r.id })), error: null };
            },
          };
          return aggiornamento;
        },
      };
    },
    async rpc(nome, argomenti) {
      finto.chiamateRpc.push({ nome, argomenti });
      return finto.rispostaRpc?.(nome, argomenti) ?? { data: null, error: null };
    },
    auth: { getSession: async () => ({ data: { session: { user: { id: 'utente-1' } } } }) },
  };
  return finto;
}
