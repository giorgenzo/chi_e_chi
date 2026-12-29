// Le righe come le restituisce PostgREST: nomi delle colonne di supabase/migrations/0001_schema.sql,
// `null` per i valori assenti. Solo tipi.
import type { Area, Attendibilita, DataIso, ProfiloProfessionale, Stagione, TipoFonte, Zona } from '../../domain/types';

export interface RigheTabelle {
  organizzazioni: { id: string; nome: string; data_riferimento: DataIso | null };
  paesi: { id: string; nome: string; ordine: number };
  competizioni: {
    id: string; paese_id: string; nome: string; livello: number;
    squadra_giovanile_principale: string; squadre_giovanili: string[] | null; zone: Zona[];
  };
  gironi: { competizione_id: string; id: string; nome: string; incluso: boolean; zone: Zona[] | null };
  ruoli: {
    id: string; nome: string; area: Area; multiplo: boolean; ordine: number; competizioni: string[] | null;
    fuori_standard: boolean; in_riga_di: string | null; con_qualifica: boolean;
    /** Dalla migrazione 0005: prima la colonna non c'è. */
    area_predefinita?: string | null;
  };
  club: {
    id: string; nome: string; citta: string; paese_id: string; colori: [string, string] | null; sigla: string | null;
  };
  partecipazioni: { club_id: string; competizione_id: string; stagione: Stagione; girone_id: string | null };
  classifiche: {
    id: string; competizione_id: string; stagione: Stagione; girone_id: string | null; fonte: string; titolo: string;
    url: string; revid: number | null; data_versione: DataIso; licenza: string; licenza_url: string; segnaposto: boolean;
  };
  righe_classifica: { classifica_id: string; club_id: string; posizione: number; punti: number; giocate: number };
  persone: {
    id: string; nome: string; cognome: string; nazionalita: string | null; profili: ProfiloProfessionale[];
  };
  fonti: { id: string; nome: string; tipo: TipoFonte | 'conferma-interna'; indirizzo: string | null };
  incarichi: {
    id: string; persona_id: string; club_id: string; ruolo_id: string; dalla: Stagione; alla: Stagione | null;
    inizio: DataIso | null; fine: DataIso | null; qualifica: string | null;
    /** Dalla migrazione 0005: prima le colonne non ci sono. */
    dicitura?: string | null; area_competenza?: string[] | null; responsabile?: string | null;
    fonte_id: string; verificato_il: DataIso; attendibilita: Attendibilita;
  };
  ruoli_vacanti: {
    id: string; club_id: string; ruolo_id: string; stagione: Stagione; fonte_id: string;
    verificato_il: DataIso; nota: string | null; dal: DataIso | null;
  };
  periodi_calciatore: {
    id: string; persona_id: string; club_id: string; dalla: Stagione; alla: Stagione;
    fonte_id: string; verificato_il: DataIso; attendibilita: Attendibilita;
  };
}

export type NomeTabella = keyof RigheTabelle;

export type Tabelle = { [T in NomeTabella]: RigheTabelle[T][] };

/** Le tabelle che il servizio legge, con le colonne che danno un ordine totale (serve per leggere a pagine). */
export const CHIAVI: Record<NomeTabella, string[]> = {
  organizzazioni: ['id'],
  paesi: ['id'],
  competizioni: ['id'],
  gironi: ['competizione_id', 'id'],
  ruoli: ['id'],
  club: ['id'],
  partecipazioni: ['club_id', 'stagione'],
  classifiche: ['id'],
  righe_classifica: ['classifica_id', 'club_id'],
  persone: ['id'],
  fonti: ['id'],
  incarichi: ['id'],
  ruoli_vacanti: ['id'],
  periodi_calciatore: ['id'],
};
