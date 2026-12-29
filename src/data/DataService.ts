import type { Cambio, FiltriNovita, OpzioniNovita, RiepilogoSettimana } from '../domain/novita';
import type { AreaOrganigramma } from '../domain/organigramma';
import type { VoceCarriera, VoceStorico } from '../domain/profilo';
import type { Collegato, Confronto, FiltroRete, GrafoRete, VistaRete } from '../domain/rete';
import type {
  Attendibilita, Attribuzione, Club, Competizione, DataIso, Fonte, Girone, Paese, Persona,
  RiferimentoFonte, RigaClassifica, Stagione, Zona,
} from '../domain/types';

export type { RiferimentoFonte };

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
  /** Qualifica ufficiale dell'Incarico, come la scrive il club. */
  dicitura?: string;
}

/** Tutto ciò che serve al Profilo persona. */
export interface ProfiloPersona {
  persona: Persona;
  /** L'Incarico attuale ("Oggi: DS · Novara"). */
  attuale?: VoceStorico;
  /** L'ultimo Incarico, solo se non ce n'è uno attuale. */
  ultimo?: VoceStorico;
  /** Incarichi passati, dal più recente (compreso `ultimo`). */
  storico: VoceStorico[];
  carriera: VoceCarriera[];
  /** Quante persone sono collegate e le prime tre della Rete. */
  rete: { totale: number; anteprima: Collegato[] };
}

/** Un risultato della scelta della persona: con l'incarico si distinguono gli omonimi. */
export interface PersonaTrovata {
  persona: Persona;
  /** L'incarico attuale o, se non c'è, l'ultimo. Assente per chi è stato solo calciatore. */
  incarico?: VoceStorico;
  /** Vero se `incarico` è quello attuale. */
  oggi: boolean;
}

/**
 * Unico punto da cui le schermate leggono i dati (V1 e V2).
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
  /**
   * I Club di un girone (o di una competizione a girone unico) nella stagione corrente, in ordine alfabetico:
   * serve quando la classifica manca. Assente = girone non incluso o competizione sconosciuta.
   */
  clubDelGirone(competizioneId: string, gironeId?: string): Promise<Club[] | undefined>;
  /** Scheda di un Club della stagione corrente. Assente = club non nella demo. */
  schedaClub(clubId: string): Promise<SchedaClub | undefined>;
  /** Fonte di un Incarico, di un Ruolo vacante o di un periodo della Carriera da calciatore. */
  fonte(rif: RiferimentoFonte): Promise<DettaglioFonte | undefined>;

  // --- V2 ---

  /** «Oggi» per la Novità: la data a cui sono fermi i dati, non quella del telefono. */
  dataRiferimento(): Promise<DataIso>;
  /** I Cambi della stagione corrente, dal più recente. Nessuno con data futura. */
  novita(filtri?: FiltriNovita): Promise<Cambio[]>;
  /** Conteggi per tipo negli ultimi 7 giorni, con gli stessi filtri. */
  riepilogoSettimana(filtri?: FiltriNovita): Promise<RiepilogoSettimana>;
  /** Le voci dei filtri della Novità, coerenti con la scelta fatta. */
  opzioniNovita(filtri?: FiltriNovita): Promise<OpzioniNovita>;
  /** Profilo di una Persona. Assente = persona sconosciuta. */
  profilo(personaId: string): Promise<ProfiloPersona | undefined>;
  /** Scelta della persona: solo persone, per nome e cognome, con un errore di battitura tollerato. */
  cercaPersone(testo: string, opzioni?: { escludi?: string }): Promise<PersonaTrovata[]>;
  /** La Rete di una Persona come grafo (persone, club, stagioni e legami). */
  grafoRete(personaId: string): Promise<GrafoRete | undefined>;
  /** La Rete per persona, una riga per collegato, ricavata dal grafo. */
  rete(personaId: string, filtro?: FiltroRete): Promise<VistaRete | undefined>;
  /** Confronto tra due Persone diverse. Assente = una delle due è sconosciuta, o è la stessa. */
  confronto(aId: string, bId: string): Promise<Confronto | undefined>;
}
