import { giorniFa } from '../lib/date';
import type { DatiDemo, FileClassifica, FileClub, FileGenerati, FileStruttura } from './formatoFile';
import club from './demo/club.json';
import generati from './demo/generati.json';
import struttura from './demo/struttura.json';

/** Tutte le classifiche: un file per competizione o girone (le scrive lo script di F2c). */
const fileClassifiche = import.meta.glob<FileClassifica>('./demo/classifiche/*.json', { eager: true, import: 'default' });

/** Mette insieme i file della demo; i "giorni fa" diventano date vere rispetto a `ora`. */
export function componiDatiDemo(
  f: { struttura: FileStruttura; club: FileClub; classifiche: FileClassifica[]; generati: FileGenerati },
  ora = new Date(),
): DatiDemo {
  const data = (n: number) => giorniFa(n, ora);
  return {
    stagione: f.struttura.stagioneCorrente,
    paesi: f.struttura.paesi,
    competizioni: f.struttura.competizioni,
    ruoli: f.struttura.ruoli,
    club: f.club.club,
    partecipazioni: f.club.partecipazioni,
    classifiche: f.classifiche.map(({ _nota, ...c }) => c),
    persone: f.generati.persone,
    fonti: f.generati.fonti,
    incarichi: f.generati.incarichi.map(({ verificatoGiorniFa, ...i }) => ({ ...i, verificatoIl: data(verificatoGiorniFa) })),
    vacanti: f.generati.vacanti.map(({ verificatoGiorniFa, ...v }) => ({ ...v, verificatoIl: data(verificatoGiorniFa) })),
    carriere: f.generati.carriere.map(({ verificatoGiorniFa, ...c }) => ({ ...c, verificatoIl: data(verificatoGiorniFa) })),
  };
}

/** I dati della demo letti dai file JSON in src/data/demo/. */
export function caricaDatiDemo(ora = new Date()): DatiDemo {
  return componiDatiDemo({
    struttura: struttura as FileStruttura,
    club: club as FileClub,
    classifiche: Object.keys(fileClassifiche).sort().map((k) => fileClassifiche[k]),
    generati: generati as FileGenerati,
  }, ora);
}
