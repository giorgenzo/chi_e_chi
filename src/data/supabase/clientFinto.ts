// Solo per i test: un database in memoria che, come PostgREST, dà al massimo `massimo` righe per richiesta.
import type { ClientLettura, Interrogazione } from './lettura';
import type { Tabelle } from './righe';

export interface OpzioniFinto {
  massimo?: number;
  /** Errore da rispondere per una tabella. */
  errore?: (tabella: string) => { message: string; code?: string } | undefined;
}

export interface ClientFinto extends ClientLettura {
  richieste: { tabella: string; da: number; a: number }[];
}

export function clientFinto(tabelle: Tabelle, { massimo = 1000, errore }: OpzioniFinto = {}): ClientFinto {
  const richieste: ClientFinto['richieste'] = [];
  return {
    richieste,
    from: (tabella) => ({
      select() {
        const ordine: string[] = [];
        const interrogazione: Interrogazione = {
          order(colonna) {
            ordine.push(colonna);
            return interrogazione;
          },
          async range(da, a) {
            richieste.push({ tabella, da, a });
            const guasto = errore?.(tabella);
            if (guasto) return { data: null, error: guasto, count: null };
            const tutte = [...(tabelle[tabella as keyof Tabelle] as unknown as Record<string, unknown>[])];
            tutte.sort((x, y) => {
              const colonna = ordine.find((c) => x[c] !== y[c]);
              return colonna === undefined ? 0 : String(x[colonna]) < String(y[colonna]) ? -1 : 1;
            });
            const data = tutte.slice(da, Math.min(a + 1, da + massimo));
            return { data: structuredClone(data), error: null, count: tutte.length };
          },
        };
        return interrogazione;
      },
    }),
  };
}
