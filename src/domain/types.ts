// Modello del dominio (V1 e V2). I nomi seguono il glossario in CONTEXT.md.
// Solo tipi: nessuna dipendenza da dove arrivano i dati (JSON della demo o backend).

/** Annata sportiva, sempre nella forma "2026-27". Si confronta come stringa. */
export type Stagione = string;

/** Data in formato ISO 8601 ("2026-12-07" o "2026-12-07T10:30:00.000Z"). */
export type DataIso = string;

// ---------------------------------------------------------------------------
// Geografia e competizioni
// ---------------------------------------------------------------------------

export interface Paese {
  id: string; // "it", "ch", "li"
  nome: string; // "Italia"
  /** Ordine nei selettori. */
  ordine: number;
}

/** Le sole 4 fasce di classifica previste (decisione dell'08/12). */
export type TipoZona = 'promozione' | 'playoff' | 'salvezza' | 'retrocessione';

export interface Zona {
  tipo: TipoZona;
  /** Prima e ultima posizione della fascia, comprese. */
  da: number;
  a: number;
  /** Nome a schermo se diverso da quello standard (es. "Playout", "Spareggio"). */
  etichetta?: string;
}

export interface Girone {
  id: string; // "A"
  nome: string; // "Girone A"
  /** Falso: il girone esiste ma non è nella demo ("Girone non incluso"). */
  incluso: boolean;
  /** Zone proprie del girone, se diverse da quelle della Competizione. */
  zone?: Zona[];
}

export interface Competizione {
  id: string; // "serie-a"
  paeseId: string;
  nome: string; // "Serie A"
  /** Ordine nel Paese (1 = massima serie). */
  livello: number;
  /** Nome della Squadra giovanile principale: "Primavera", "Juniores Nazionale U19", "U21". */
  squadraGiovanilePrincipale: string;
  /**
   * Tutte le squadre giovanili possibili nella Competizione (compresa la principale). Servono per dire
   * quale squadra segue uno scout o allena un tecnico (F3c). Assente = solo la principale.
   */
  squadreGiovanili?: string[];
  /** Vuoto = girone unico. */
  gironi: Girone[];
  /** Zone di classifica (valgono per tutti i gironi che non hanno le proprie). */
  zone: Zona[];
}

/** Un Club in una Competizione (e nel suo Girone) per una Stagione. */
export interface Partecipazione {
  clubId: string;
  competizioneId: string;
  stagione: Stagione;
  gironeId?: string;
}

// ---------------------------------------------------------------------------
// Classifica: dati reali, in file separati con la loro licenza
// ---------------------------------------------------------------------------

export interface RigaClassifica {
  clubId: string;
  posizione: number;
  punti: number;
  /** Partite giocate. */
  giocate: number;
}

/** Da dove viene la classifica. È l'unico link vero e apribile dell'app (lo chiede la licenza). */
export interface Attribuzione {
  fonte: string; // "Wikipedia in italiano"
  /** Titolo della pagina della fonte. */
  titolo: string;
  url: string;
  /** Numero della versione della pagina (revid), se la fonte lo ha. */
  revid?: number;
  /** Data della versione della pagina usata per l'istantanea. */
  dataVersione: DataIso;
  licenza: string; // "CC BY-SA 4.0"
  licenzaUrl: string;
  /** Vero se i valori sono di prova e vanno sostituiti dall'istantanea vera (F2c). */
  segnaposto?: boolean;
}

export interface Classifica {
  competizioneId: string;
  stagione: Stagione;
  gironeId?: string;
  righe: RigaClassifica[];
  attribuzione: Attribuzione;
}

// ---------------------------------------------------------------------------
// Club, Ruoli, Persone
// ---------------------------------------------------------------------------

export interface Club {
  id: string;
  nome: string;
  citta: string;
  /** Paese del Club: può essere diverso da quello della Competizione (es. Vaduz, Liechtenstein, in Super League). */
  paeseId: string;
  /** Colori dello stemma segnaposto: [sfondo, iniziali]. Assenti = grigio neutro. */
  colori?: [string, string];
  /** Iniziali dello stemma segnaposto. Assenti = ricavate dal nome. */
  sigla?: string;
}

/** Le due aree dell'Organigramma. */
export type Area = 'prima-squadra' | 'settore-giovanile';

/**
 * Ruolo dell'Organigramma standard, come dato: aggiungerne uno non richiede di cambiare le schermate.
 * Nel nome, "{squadraGiovanile}" si sostituisce con la Squadra giovanile principale della Competizione.
 */
export interface Ruolo {
  id: string; // "direttore-sportivo"
  nome: string; // "Direttore sportivo", "Allenatore {squadraGiovanile}"
  area: Area;
  /** Vero se il ruolo può avere più Persone (Scouting: 0…N). */
  multiplo: boolean;
  /** Ordine dentro l'area. */
  ordine: number;
  /** Solo per queste Competizioni. Assente = tutte. */
  competizioni?: string[];
  /**
   * Ruolo fuori dall'Organigramma standard (F3c): il generatore non gli dà una quota di compilazione.
   * Per il resto vale la regola di tutti: senza dati non compare, e conta in Rete e Confronto. Assente = falso.
   */
  fuoriStandard?: boolean;
  /**
   * Id del ruolo nella cui riga stanno le Persone di questo (Patron e Co-presidente in quella del Presidente).
   * Il ruolo resta a sé, con il suo nome. Stessa area, e `ordine` maggiore di quello del ruolo principale.
   */
  inRigaDi?: string;
  /** Le Persone del ruolo possono avere la squadra giovanile seguita (`Incarico.qualifica`): scout e allenatori. */
  conQualifica?: boolean;
  /** Area geografica che vale se l'Incarico non ne dice una («Scout area Italia» → «Italia»). */
  areaPredefinita?: string;
}

/** Link a un profilo professionale. Nella demo è inventato e si mostra come testo, non apribile. */
export interface ProfiloProfessionale {
  tipo: string; // "LinkedIn", "Pagina ufficiale"
  indirizzo: string;
}

export interface Persona {
  id: string;
  nome: string;
  cognome: string;
  /** Nessun recapito (ADR 0002): solo profili professionali. */
  profili?: ProfiloProfessionale[];
}

// ---------------------------------------------------------------------------
// Fonti, Incarichi, Carriere
// ---------------------------------------------------------------------------

/**
 * Quanto è sicuro un dato con un nome. "Non verificato" senza nome non è un'attendibilità:
 * nell'app quel ruolo non compare (deciso dal committente il 12/12/2026).
 */
export type Attendibilita = 'alta' | 'media' | 'fonti-discordanti';

export type TipoFonte = 'sito-ufficiale' | 'comunicato' | 'articolo';

/** Da dove arriva un dato. Nella demo è inventata e l'indirizzo non si apre. */
export interface Fonte {
  id: string;
  nome: string;
  tipo: TipoFonte;
  /** Indirizzo mostrato come testo. */
  indirizzo: string;
}

/** Ciò che ogni dato su una Persona porta con sé. */
export interface DatoVerificato {
  fonteId: string;
  /** Data di verifica. */
  verificatoIl: DataIso;
  attendibilita: Attendibilita;
}

/** Persona + Ruolo + Club per una o più Stagioni. */
export interface Incarico extends DatoVerificato {
  id: string;
  personaId: string;
  clubId: string;
  ruoloId: string;
  /** Prima stagione. */
  dalla: Stagione;
  /** Ultima stagione. Assente = ancora in corso. */
  alla?: Stagione;
  /** Date esatte, solo se la fonte le riporta. */
  inizio?: DataIso;
  fine?: DataIso;
  /**
   * Squadra giovanile seguita ("U17"), in testo secondario accanto al nome. Solo nei ruoli `conQualifica`.
   */
  qualifica?: string;
  /** Qualifica ufficiale, come la scrive il club nella sua lingua. */
  dicitura?: string;
  /** Aree geografiche di competenza. Assente = vale quella predefinita del Ruolo, se c'è. */
  area?: string[];
  /** Responsabile diretto: nome e cognome come scritti. Il collegamento alla Persona si ricava leggendo. */
  responsabile?: string;
}

/** Ruolo certamente scoperto in un Club, con la Fonte che lo dice (stato deciso dal committente l'11/12/2026). */
export interface RuoloVacante {
  id: string;
  clubId: string;
  ruoloId: string;
  stagione: Stagione;
  fonteId: string;
  verificatoIl: DataIso;
  /** Es. "Esonero, sostituto non ancora annunciato". */
  nota?: string;
  /** Da quando il ruolo è scoperto, solo se la fonte lo riporta. Senza, Novità ricava la data (vedi novita.ts). */
  dal?: DataIso;
}

/** Un periodo della Carriera da calciatore (V2). */
export interface PeriodoDaCalciatore extends DatoVerificato {
  id: string;
  personaId: string;
  clubId: string;
  dalla: Stagione;
  alla: Stagione;
}

/**
 * Di quale dato si chiede la fonte: un Incarico, un Ruolo vacante o un periodo della Carriera da calciatore.
 */
export type RiferimentoFonte =
  | { tipo: 'incarico'; id: string }
  | { tipo: 'vacante'; id: string }
  | { tipo: 'carriera'; id: string };
