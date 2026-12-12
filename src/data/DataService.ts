import type { AreaOrganigramma } from '../domain/organigramma';
import type {
  Attendibilita, Attribuzione, Club, Competizione, DataIso, Fonte, Girone, Paese, Persona,
  RigaClassifica, Stagione, Zona,
} from '../domain/types';

/** Una riga di classifica con il suo Club e la zona in cui cade. */
export interface RigaClassificaClub extends RigaClassifica {
  club: Club;
  zona?: Zona;
}

/** Classifica di un girone (o di una competizione a girone unico), pronta da mostrare. */
export interface ClassificaGirone {
  paese: Paese;
  competizione: Competizione;
  girone?: Girone;
  stagione: Stagione;
  /** "Serie A", "Serie D Girone A". */
  etichetta: string;
  /** In ordine di posizione. */
  righe: RigaClassificaClub[];
  /** Fonte, licenza e data della classifica (riga di attribuzione, unico link apribile). */
  attribuzione: Attribuzione;
}

/** Tutto ciò che serve alla scheda club. */
export interface SchedaClub {
  club: Club;
  /** Paese del Club (può essere diverso da quello della Competizione). */
  paese: Paese;
  competizione: Competizione;
  girone?: Girone;
  stagione: Stagione;
  /** "Serie D Girone A". */
  etichetta: string;
  /** Posizione, punti e zona; assente se la classifica non ha il club. */
  classifica?: RigaClassificaClub;
  /** Prima squadra, poi Settore giovanile: solo i ruoli con un nome o Vacanti (un'area può essere vuota). */
  organigramma: AreaOrganigramma[];
  /** La verifica più recente tra i dati dell'organigramma ("Aggiornato N giorni fa"). */
  ultimaVerifica?: DataIso;
}

/** Di quale dato si chiede la fonte: un Incarico o un Ruolo vacante. */
export type RiferimentoFonte = { tipo: 'incarico'; id: string } | { tipo: 'vacante'; id: string };

/** Contenuto del pannello Fonte. */
export interface DettaglioFonte {
  rif: RiferimentoFonte;
  fonte: Fonte;
  verificatoIl: DataIso;
  /** Assente per un Ruolo vacante (è un fatto riportato dalla fonte, non un nome da pesare). */
  attendibilita?: Attendibilita;
  club: Club;
  /** Nome del ruolo a schermo: "Allenatore Primavera". */
  ruolo: string;
  /** Assente per un Ruolo vacante. */
  persona?: Persona;
  /** Es. "Esonero, sostituto non ancora annunciato". */
  nota?: string;
}

/**
 * Unico punto da cui le schermate leggono i dati (V1).
 * Le schermate chiedono, non calcolano: zone, organigramma e stati arrivano già pronti.
 * Nella demo l'implementazione legge i file JSON; nell'app vera chiamerà il backend.
 */
export interface DataService {
  /** Paesi con almeno una Competizione nella demo, in ordine. */
  paesi(): Promise<Paese[]>;
  /** Competizioni di un Paese, dalla più alta. Ogni Competizione elenca i suoi gironi (anche non inclusi). */
  competizioni(paeseId: string): Promise<Competizione[]>;
  /** Classifica di un girone; senza `gironeId` per le competizioni a girone unico. Assente = girone non incluso. */
  classifica(competizioneId: string, gironeId?: string): Promise<ClassificaGirone | undefined>;
  /** Scheda di un Club della stagione corrente. Assente = club non nella demo. */
  schedaClub(clubId: string): Promise<SchedaClub | undefined>;
  /** Fonte di un Incarico o di un Ruolo vacante. */
  fonte(rif: RiferimentoFonte): Promise<DettaglioFonte | undefined>;
}
