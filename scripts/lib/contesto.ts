/**
 * Ciò che i passi V2 del generatore (cambi.ts, storico.ts) condividono con generatore.ts:
 * gli elenchi già generati, a cui si accodano i dati nuovi, e il modo di creare persone e fonti.
 */
import type { FileStruttura, IncaricoNelFile, PeriodoNelFile, VacanteNelFile } from '../../src/data/formatoFile.ts';
import type { Club, DataIso, Fonte, Partecipazione, Persona, Stagione } from '../../src/domain/types.ts';
import { inStagione } from '../../src/domain/stagioni.ts';
import type { Casuale } from './casuale.ts';

export interface Contesto {
  struttura: FileStruttura;
  /** Tutti i club, anche quelli che stanno solo nello Storico (senza Partecipazione). */
  club: Club[];
  /** Solo quelle della stagione corrente. */
  partecipazioni: Partecipazione[];
  stagione: Stagione;
  /** «Oggi» dei dati: la data dell'istantanea della classifica. */
  dataRiferimento: DataIso;
  persone: Persona[];
  fonti: Fonte[];
  incarichi: IncaricoNelFile[];
  vacanti: VacanteNelFile[];
  carriere: PeriodoNelFile[];
  /** Una persona inventata nuova (nome mai ripetuto e mai nell'elenco di esclusione). */
  nuovaPersona(paeseId: string, r: Casuale): Persona;
  fonteUfficiale(clubId: string): string;
  comunicato(clubId: string): string;
}

const GIORNO = 24 * 60 * 60 * 1000;
export const giorniTra = (da: DataIso, a: DataIso) => Math.round((Date.parse(a) - Date.parse(da)) / GIORNO);
/** La data `n` giorni dopo `iso` (prima, se `n` è negativo), AAAA-MM-GG. */
export const piuGiorni = (iso: DataIso, n: number) => new Date(Date.parse(iso) + n * GIORNO).toISOString().slice(0, 10);

export const idIncarico = (incarichi: IncaricoNelFile[]) => `inc-${String(incarichi.length + 1).padStart(4, '0')}`;
export const idVacante = (vacanti: VacanteNelFile[]) => `vac-${String(vacanti.length + 1).padStart(2, '0')}`;

export const notaVacante = (ruoloId: string) =>
  ruoloId.startsWith('allenatore') ? 'Esonero, sostituto non ancora annunciato' : 'Dimissioni, nessun sostituto annunciato';

/** Chi è in carica oggi in un ruolo di un club. */
export const titolari = (ctx: Contesto, clubId: string, ruoloId: string) =>
  ctx.incarichi.filter((i) =>
    i.clubId === clubId && i.ruoloId === ruoloId && !i.fine && inStagione(ctx.stagione, i.dalla, i.alla));

export const clubDellaCompetizione = (ctx: Contesto, competizioneId: string) =>
  ctx.partecipazioni.filter((p) => p.competizioneId === competizioneId).map((p) => p.clubId).sort();
