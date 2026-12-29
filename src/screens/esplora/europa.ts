// Logica pura di «Italia» ed «Europa» in Esplora. Europa è tutto ciò che non è l'Italia (Svizzera compresa):
// il raggruppamento si ricava qui, senza campi nuovi nei dati né nel servizio.
import type { DataService } from '../../data/DataService';
import type { Competizione, Paese } from '../../domain/types';

export const ID_ITALIA = 'it';

/** Una riga dell'elenco di Europa: una Competizione di un Paese, con il numero dei suoi Club. */
export interface Campionato {
  paese: Paese;
  competizione: Competizione;
  /** Assente se non si sa (nessun girone incluso). */
  club?: number;
}

/** I Paesi di Europa, nel loro ordine. */
export function paesiEsteri(paesi: Paese[]): Paese[] {
  return paesi.filter((p) => p.id !== ID_ITALIA).sort((a, b) => a.ordine - b.ordine);
}

/** Chiave di cache dell'elenco (vedi `useDati`). */
export function chiaveCampionati(esteri: Paese[]): string {
  return `esplora:campionati:${esteri.map((p) => p.id).join(',')}`;
}

type Letture = Pick<DataService, 'competizioni' | 'clubDelGirone'>;

/** Una riga per Competizione, nell'ordine dei Paesi e poi dalla più alta. */
export async function leggiCampionati(s: Letture, paesi: Paese[]): Promise<Campionato[]> {
  const perPaese = await Promise.all(paesiEsteri(paesi).map(async (paese) =>
    Promise.all((await s.competizioni(paese.id)).map(async (competizione): Promise<Campionato> =>
      ({ paese, competizione, club: await contaClub(s, competizione) })))));
  return perPaese.flat();
}

async function contaClub(s: Letture, c: Competizione): Promise<number | undefined> {
  const gironi = c.gironi.length > 0 ? c.gironi.map((g) => g.id) : [undefined];
  const elenchi = (await Promise.all(gironi.map((g) => s.clubDelGirone(c.id, g)))).filter((x) => x !== undefined);
  return elenchi.length > 0 ? elenchi.reduce((n, x) => n + x.length, 0) : undefined;
}

/** "Bundesliga · 18 club". */
export function sottotitoloCampionato(c: Campionato): string {
  return c.club === undefined ? c.competizione.nome : `${c.competizione.nome} · ${c.club} club`;
}

/** "Germania · Bundesliga". */
export function titoloCampionato(c: Campionato): string {
  return `${c.paese.nome} · ${c.competizione.nome}`;
}
