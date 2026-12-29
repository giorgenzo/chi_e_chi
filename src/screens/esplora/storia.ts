// Il tasto Indietro in Europa: un campionato aperto sta nella cronologia sopra l'elenco,
// così Indietro (del telefono o del browser) torna all'elenco e non esce da Esplora.
// Regola: c'è un passo in più solo mentre si vede un campionato aperto.
import type { StatoNav } from '../../lib/navigazione';
import { conCampionato, voceScelta, type SceltaEsplora } from './scelta';

/** Ciò che viaggia con le pagine di Esplora nella cronologia. */
export type StatoEsplora = StatoNav & {
  /** Il campionato di questa pagina; `null` = l'elenco; assente = decide la memoria sul telefono. */
  campionatoEuropa?: string | null;
  /** Sotto questa pagina c'è quella dell'elenco: per tornarci basta un passo indietro. */
  sopraElenco?: boolean;
};

/** Un movimento nella cronologia, sempre sulla rotta di Esplora. */
export type Passo =
  | { tipo: 'indietro' }
  | { tipo: 'sostituisci' | 'aggiungi'; stato: StatoEsplora };

/**
 * Apre un campionato: la pagina di adesso diventa l'elenco e il campionato le va sopra.
 * Se la pagina è già sopra un elenco (Avanti fatto stando in Italia) si cambia solo il campionato.
 */
export function passiApri(stato: StatoEsplora, campionato: string): Passo[] {
  if (stato.sopraElenco) return [{ tipo: 'sostituisci', stato: { ...stato, campionatoEuropa: campionato } }];
  return [
    { tipo: 'sostituisci', stato: { ...stato, campionatoEuropa: null } },
    { tipo: 'aggiungi', stato: { campionatoEuropa: campionato, sopraElenco: true } },
  ];
}

/** «‹ Campionati»: indietro di un passo; se sotto non c'è l'elenco, la pagina di adesso lo diventa. */
export function passiElenco(stato: StatoEsplora): Passo[] {
  return stato.sopraElenco
    ? [{ tipo: 'indietro' }]
    : [{ tipo: 'sostituisci', stato: { ...stato, campionatoEuropa: null } }];
}

/** Da un campionato aperto a «Italia»: si toglie il passo in più (il campionato resta in memoria). */
export function passiLascia(stato: StatoEsplora): Passo[] {
  return stato.sopraElenco ? [{ tipo: 'indietro' }] : [];
}

/**
 * La memoria dopo un passo nella cronologia (Indietro, Avanti, ritorno da una scheda).
 * Assente = non cambia. In Italia la cronologia non tocca il campionato ricordato.
 */
export function allineaAllaStoria(s: SceltaEsplora, stato: StatoEsplora): SceltaEsplora | undefined {
  const c = stato.campionatoEuropa;
  if (c === undefined || voceScelta(s) !== 'europa' || s.campionato === c) return undefined;
  return conCampionato(s, c);
}
