// Coda «Da approvare»: le Proposte di cambio. I nomi seguono CONTEXT.md.
// Il contenuto di ogni tipo è fissato qui e controllato da `contenuto.ts`; lo stesso schema vale per la funzione
// SQL `approva_proposta` (supabase/migrations/0004_approvazione.sql), che è l'unica a scrivere nel catalogo.
import type { TipoCambio } from '../domain/novita';
import type { Attendibilita, DataIso, Stagione, TipoFonte } from '../domain/types';

/** Come i Cambi: da una proposta approvata Novità ricava il Cambio dello stesso tipo. */
export type TipoProposta = TipoCambio;

export type StatoProposta = 'in-attesa' | 'approvata' | 'scartata';

/** «Da verificare» esiste solo qui: nel catalogo entrano solo le altre tre (n. 69). */
export type AttendibilitaProposta = Attendibilita | 'da-verificare';

/** Le tre attendibilità che l'Admin può scegliere per approvare. */
export const ATTENDIBILITA_AMMESSE: Attendibilita[] = ['alta', 'media', 'fonti-discordanti'];

export type TipoFonteProposta = TipoFonte | 'conferma-interna';

export const TIPI_FONTE: TipoFonteProposta[] = ['sito-ufficiale', 'comunicato', 'articolo', 'conferma-interna'];

/** La Fonte sta dentro la proposta: nel catalogo si crea solo all'approvazione. */
export interface FonteProposta {
  tipo: TipoFonteProposta;
  nome: string;
  /** Obbligatorio per ogni tipo tranne la Conferma interna. */
  url?: string;
  /** Quando la fonte è stata controllata: è la data che si vede nell'app. Assente = il giorno dell'approvazione. */
  verificatoIl?: DataIso;
}

/** Ciò che un nuovo incarico (anche da cambio di ruolo) può dire in più, tutto facoltativo. */
export interface CampiIncarico {
  /** Qualifica ufficiale. */
  dicitura?: string;
  /** Aree geografiche. */
  area?: string[];
  /** Responsabile diretto, nome e cognome. */
  responsabile?: string;
}

/** Una Persona già nel catalogo, oppure una nuova (da creare all'approvazione). */
export type PersonaProposta =
  | { id: string }
  | { nome: string; cognome: string; nazionalita?: string };

/**
 * Il contenuto di una proposta: `prima` e `dopo`, sempre presenti.
 * - nuovo-incarico: `prima` nullo; la persona, il club, il ruolo e da quando.
 * - uscita: `prima` è l'incarico che finisce; `dopo` la data di fine (e la stagione finale, se diversa dal calcolo).
 * - ruolo-vacante: `prima` è, se c'è, l'incarico di chi lascia (si chiude con la proposta); `dopo` il ruolo scoperto.
 * - cambio-ruolo: `prima` è l'incarico di oggi; `dopo` il ruolo nuovo, nello stesso club e per la stessa persona.
 */
export type ContenutoProposta =
  | {
    tipo: 'nuovo-incarico';
    prima: null;
    dopo: CampiIncarico & {
      persona: PersonaProposta; clubId: string; ruoloId: string; dalla: Stagione; inizio?: DataIso; qualifica?: string;
    };
  }
  | { tipo: 'uscita'; prima: { incaricoId: string }; dopo: { fine: DataIso; alla?: Stagione } }
  | {
    tipo: 'ruolo-vacante';
    prima: { incaricoId?: string };
    dopo: { clubId: string; ruoloId: string; stagione: Stagione; dal?: DataIso; nota?: string };
  }
  | {
    tipo: 'cambio-ruolo';
    prima: { incaricoId: string };
    dopo: CampiIncarico & { ruoloId: string; dalla: Stagione; inizio?: DataIso };
  };

/** Una proposta da scrivere in coda: nasce «in attesa», con chi la crea e quando messi dal database. */
export interface PropostaNuova {
  contenuto: ContenutoProposta;
  fonte: FonteProposta;
  attendibilita: AttendibilitaProposta;
  nota?: string;
}

/** Una riga di `proposte` come la dà PostgREST. */
export interface RigaProposta {
  id: string;
  tipo: string;
  stato: string;
  contenuto: unknown;
  fonte: unknown;
  attendibilita: string | null;
  creata_da: string;
  creata_il: string;
  decisa_da: string | null;
  decisa_il: string | null;
  nota: string | null;
}

export interface Proposta {
  id: string;
  tipo: TipoProposta;
  stato: StatoProposta;
  /** Assente se il contenuto non ha la forma attesa (`problemi` dice perché): una proposta così si può solo scartare. */
  contenuto?: ContenutoProposta;
  fonte?: FonteProposta;
  /** Assente = come «Da verificare»: non si può approvare finché l'Admin non la sceglie. */
  attendibilita?: AttendibilitaProposta;
  problemi: string[];
  creataDa: string;
  creataIl: string;
  decisaDa?: string;
  decisaIl?: string;
  nota?: string;
}

/** Vero se, per approvarla, l'Admin deve prima scegliere l'attendibilità. */
export const daVerificare = (p: Pick<Proposta, 'attendibilita'>): boolean =>
  p.attendibilita === undefined || p.attendibilita === 'da-verificare';
