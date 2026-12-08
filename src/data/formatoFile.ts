// Forma dei file JSON della demo (cartella src/data/demo/). Solo tipi.
// Tre famiglie di file, tenute separate:
// - struttura.json   paesi, competizioni (zone, gironi), ruoli dell'organigramma   (scritto a mano)
// - club.json        club veri e loro partecipazioni                               (scritto a mano)
// - classifiche/*.json  classifiche reali, con fonte e licenza (CC BY-SA 4.0)      (scritte dallo script, F2c)
// - generati.json    persone, fonti, incarichi, vacanti INVENTATI                  (scritto dal generatore)
// I dati inventati non ricadono sotto la licenza della classifica: per questo stanno in file diversi.

import type {
  Classifica, Club, Competizione, Fonte, Incarico, Paese, Partecipazione, PeriodoDaCalciatore,
  Persona, Ruolo, RuoloVacante, Stagione,
} from '../domain/types';

export interface FileStruttura {
  stagioneCorrente: Stagione;
  paesi: Paese[];
  competizioni: Competizione[];
  ruoli: Ruolo[];
}

export interface FileClub {
  club: Club[];
  partecipazioni: Partecipazione[];
}

export type FileClassifica = Classifica & { _nota?: string };

/** Nei file le date di verifica sono "giorni fa": all'avvio diventano date vere, così la demo appare aggiornata. */
export type IncaricoNelFile = Omit<Incarico, 'verificatoIl'> & { verificatoGiorniFa: number };
export type VacanteNelFile = Omit<RuoloVacante, 'verificatoIl'> & { verificatoGiorniFa: number };
export type PeriodoNelFile = Omit<PeriodoDaCalciatore, 'verificatoIl'> & { verificatoGiorniFa: number };

export interface FileGenerati {
  _nota?: string;
  seme: number;
  stagione: Stagione;
  persone: Persona[];
  fonti: Fonte[];
  incarichi: IncaricoNelFile[];
  vacanti: VacanteNelFile[];
  carriere: PeriodoNelFile[];
}

/** Tutti i dati della demo, già pronti (date vere al posto dei "giorni fa"). */
export interface DatiDemo {
  stagione: Stagione;
  paesi: Paese[];
  competizioni: Competizione[];
  ruoli: Ruolo[];
  club: Club[];
  partecipazioni: Partecipazione[];
  classifiche: Classifica[];
  persone: Persona[];
  fonti: Fonte[];
  incarichi: Incarico[];
  vacanti: RuoloVacante[];
  carriere: PeriodoDaCalciatore[];
}
