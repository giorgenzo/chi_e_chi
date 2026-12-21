/**
 * Ascolto dei siti dei club: legge le notizie e segnala i possibili cambi di incarico.
 * Logica testabile senza rete e senza disco; il punto d'ingresso è scripts/ascolto.ts.
 * Gli avvisi contengono nomi veri: vanno fuori dal repository (vedi controllaCartella).
 * Si salvano solo club, data, titolo, link e parole trovate: mai il testo della notizia.
 */
import { decodificaEntita, USER_AGENT } from './classifica.ts';

// ---------------------------------------------------------------------------
// Parole del filtro (modificabili): [nome mostrato negli avvisi, espressione]
// ---------------------------------------------------------------------------

const parola = (espressione: string, opzioni = 'iu') => new RegExp(`(?<![\\p{L}\\d])(?:${espressione})(?![\\p{L}\\d])`, opzioni);

export const RUOLI: [string, RegExp][] = [
  ['presidente', parola('(?:vice[ -]?)?president(?:e|essa)')],
  ['direttore sportivo', parola('(?:direttore|direttrice|direzione) sportiv[oa]')],
  ['direttore sportivo', parola('DS|Ds', 'u')],
  ['direttore generale', parola('(?:direttore|direttrice|direzione) generale')],
  ['direttore generale', parola('DG|Dg', 'u')],
  ['direttore tecnico', parola('(?:direttore|direttrice|direzione) tecnic[oa]')],
  ['direttore operativo', parola('(?:direttore|direttrice|direzione) operativ[oa]')],
  // «sponsor tecnico», «aspetto tecnico»… non sono persone; «direttore tecnico» ha la sua riga.
  ['tecnico', parola('(?<!(?:sponsor|partner|aspetto|livello|materiale|gesto|direttore) )tecnico')],
  ['allenatore', parola('allenator[ei]|allenatrice')],
  ['responsabile', parola('responsabil[ei]')],
  ['settore giovanile', parola('settore giovanile')],
  ['scouting', parola('scouting')],
];

export const CAMBI: [string, RegExp][] = [
  ['nuovo', parola('nuov[oaie]')],
  ['nominato', parola('nominat[oaie]|nomina')],
  ['benvenuto', parola('benvenut[oaie]')],
  ['esonero', parola('esoner(?:o|a|at[oaie])')],
  ['sollevato', parola('sollevat[oaie]')],
  ['dimissioni', parola('dimission[ei]|dimissionari[oa]|dimess[oaie]|dimette')],
  ['risoluzione', parola('risoluzion[ei]')],
  ['incarico', parola('incaric(?:o|hi|at[oaie])')],
  ['non è più', parola('non (?:è|sarà) più')],
  ['lascia', parola('lascia(?:no|t[oaie])?')],
  ['subentra', parola('subentr(?:a|ano|o|at[oaie]|erà)')],
];

/** Parole che indicano un giocatore o una giocatrice. */
const GIOCATORI = 'portier[ei]|difensor[ei]|terzin[oi]|centrocampist[aie]|estern[oi]|trequartist[aie]|attaccant[ei]|calciator[ei]|calciatric[ei]|giocator[ei]|giocatric[ei]';

/** Titoli di cronache, programmi e arrivi di giocatori: si scartano se il titolo non dice già il cambio. */
const TITOLI_DA_SCARTARE: RegExp[] = [
  /(?<![\d/.-])\d{1,2}\s?[-–]\s?\d{1,2}(?![\d/.-])/u, // risultato, es. 2-1
  parola('cronaca|tabellino|highlights|risultati|classifica|convocati|programma|pre[ -]?partita|post[ -]?partita|giornata|weekend|fine settimana|biglietti|prevendita|intervista|vs'),
  parola(GIOCATORI),
];
/** Segni di un tabellino nel testo. */
const TABELLINO = /(?<!\p{L})(?:marcatori|reti|arbitro|ammoniti)\s*:/iu;
/** Frasi in cui il ruolo fa solo da contorno («a disposizione del tecnico»). */
const CONTORNO = /(?:agli ordini|a disposizione) (?:di |del |dell'|della )?(?:mister |tecnico |allenatore |allenatrice )+/giu;
/** Frasi su un giocatore che arriva. */
const NUOVO_GIOCATORE = parola(`(?:nuov[oaie]|benvenut[oaie]) (?:\\p{L}+ ){0,2}?(?:${GIOCATORI}|innest[oi]|acquist[oi])`);

// ---------------------------------------------------------------------------
// Fonti
// ---------------------------------------------------------------------------

export interface Fonte {
  club: string;
  tipo: 'rss' | 'pagina' | 'spenta';
  indirizzo?: string;
  motivo?: string;
  /** RSS di WordPress: si leggono anche ?paged=2 e seguenti (fino al già visto, o con --dal fino alla data). */
  pagine?: boolean;
  /** Nomi del club che contengono parole del filtro (es. «Nuova …»): non contano come cambio. */
  ignora?: string[];
  /** Pagina: espressione sul percorso dei link alle notizie. */
  link?: string;
  classeBlocco?: string;
  classeTitolo?: string;
  classeData?: string;
  classeTesto?: string;
}

export class ErroreAscolto extends Error {
  constructor(messaggio: string) {
    super(messaggio);
    this.name = 'ErroreAscolto';
  }
}

/** Domini che non si leggono mai, qualunque cosa dica l'elenco (condizioni d'uso o robots). */
const VIETATI = /(^|\.)(lnd\.it|transfermarkt\.[a-z.]+|tuttocampo\.it|legaseriea\.it|linkedin\.com|lnkd\.in|facebook\.com|fb\.com|instagram\.com|twitter\.com|x\.com|t\.co|tiktok\.com|youtube\.com|youtu\.be|threads\.net|threads\.com|telegram\.org|t\.me)$/i;

export function vietata(indirizzo: string): boolean {
  return VIETATI.test(new URL(indirizzo).hostname.replace(/\.$/, ''));
}

/** Controlla l'elenco prima di qualsiasi richiesta. */
export function validaFonti(voci: unknown): Fonte[] {
  if (!Array.isArray(voci)) throw new ErroreAscolto('L\'elenco delle fonti deve avere la lista "fonti".');
  return (voci as Fonte[]).map((f, i) => {
    const chi = f?.club ? `«${f.club}»` : `voce ${i + 1}`;
    if (!f?.club || !['rss', 'pagina', 'spenta'].includes(f.tipo)) {
      throw new ErroreAscolto(`Fonte ${chi}: servono "club" e "tipo" (rss, pagina, spenta).`);
    }
    if (f.indirizzo !== undefined) {
      if (!/^https?:\/\//i.test(f.indirizzo)) throw new ErroreAscolto(`Fonte ${chi}: l'indirizzo deve iniziare con http:// o https://.`);
      if (vietata(f.indirizzo)) throw new ErroreAscolto(`Fonte vietata nell'elenco (${chi}): ${new URL(f.indirizzo).hostname}. Toglila da scripts/ascolto-fonti.json.`);
    }
    if (f.tipo === 'spenta' && !f.motivo) throw new ErroreAscolto(`Fonte ${chi}: una fonte spenta deve avere il "motivo".`);
    if (f.tipo !== 'spenta' && !f.indirizzo) throw new ErroreAscolto(`Fonte ${chi}: manca l'"indirizzo".`);
    if (f.tipo === 'pagina' && !f.link) throw new ErroreAscolto(`Fonte ${chi}: per una pagina serve "link".`);
    return f;
  });
}

// ---------------------------------------------------------------------------
// Cartella di uscita
// ---------------------------------------------------------------------------

/** `percorso` è assoluto e senza collegamenti simbolici; `esiste` guarda sul disco. */
export function controllaCartella(percorso: string | undefined, esiste: (p: string) => boolean): void {
  if (!percorso) {
    throw new ErroreAscolto('Manca la cartella degli avvisi: imposta ASCOLTO_DIR con un percorso fuori da ogni repository (gli avvisi contengono nomi veri).');
  }
  const parti = percorso.split('/').filter(Boolean);
  for (let n = parti.length; n >= 0; n--) {
    const cartella = `/${parti.slice(0, n).join('/')}`.replace(/\/$/, '');
    if (esiste(`${cartella}/.git`)) {
      throw new ErroreAscolto('ASCOLTO_DIR è dentro un repository git: gli avvisi contengono nomi veri e non devono poter finire in un commit. Scegli una cartella fuori.');
    }
  }
}

// ---------------------------------------------------------------------------
// Lettura di RSS e pagine
// ---------------------------------------------------------------------------

export interface Notizia {
  titolo: string;
  link: string;
  /** AAAA-MM-GG nel fuso di Roma, o null se la fonte non la dà. */
  data: string | null;
  /** Serve solo al filtro: non si salva mai. */
  testo: string;
}

const giorno = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' });

function dataIso(valore: string | undefined): string | null {
  if (!valore) return null;
  const italiana = /^\s*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(valore);
  if (italiana) return `${italiana[3]}-${italiana[2].padStart(2, '0')}-${italiana[1].padStart(2, '0')}`;
  const d = new Date(valore.trim());
  return Number.isNaN(d.getTime()) ? null : giorno.format(d);
}

const LETTERE: Record<string, string> = {
  agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù', Egrave: 'È', Agrave: 'À',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', hellip: '…', mdash: '—',
};
const decodifica = (s: string) => decodificaEntita(s.replace(/&([A-Za-z]+);/g, (tutto, e: string) => LETTERE[e] ?? tutto));

/** Testo di un frammento HTML; i blocchi e gli a capo diventano righe, così le frasi non si fondono. */
export function testoDi(html: string): string {
  const righe = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(?:p|br|div|li|ul|ol|h[1-6]|tr|td|blockquote|figure|figcaption)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');
  return decodifica(righe).replace(/[^\S\n]+/g, ' ').replace(/ ?\n[\s]*/g, '\n').trim();
}

const inRiga = (html: string) => testoDi(html).replace(/\n/g, ' ');

function indirizzoWeb(valore: string, base: string): URL | null {
  try {
    const u = new URL(decodifica(valore.trim()), base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}

export function leggiRss(xml: string, base: string): Notizia[] {
  const notizie: Notizia[] = [];
  for (const [, voce] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    // Contenuto di un elemento: dentro CDATA è già HTML, altrimenti è codificato una volta.
    const campo = (nome: string) => {
      const m = new RegExp(`<${nome}\\b[^>]*>([\\s\\S]*?)</${nome}>`, 'i').exec(voce);
      if (!m) return '';
      const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(m[1]);
      return cdata ? cdata[1] : decodifica(m[1]);
    };
    const link = indirizzoWeb(campo('link'), base);
    const titolo = inRiga(campo('title'));
    if (!link || !titolo) continue;
    const testo = testoDi(campo('content:encoded') || campo('description'))
      .replace(/(?:The post|L'articolo|L’articolo) [\s\S]*?(?:appeared first on|proviene da)[^\n]*$/i, '')
      .trim();
    notizie.push({ titolo, link: link.href, data: dataIso(campo('pubDate') || campo('dc:date')), testo });
  }
  return notizie;
}

/** Contenuto di tutti gli elementi che hanno quella classe (con gli annidamenti). */
function elementi(html: string, classe: string): string[] {
  const trovati: string[] = [];
  for (const m of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*?\sclass\s*=\s*(["'])(.*?)\2[^>]*>/gi)) {
    if (!m[3].split(/\s+/).includes(classe)) continue;
    const inizio = m.index! + m[0].length;
    const tag = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, 'gi');
    tag.lastIndex = inizio;
    let aperti = 1;
    let t: RegExpExecArray | null = null;
    while (aperti > 0 && (t = tag.exec(html))) aperti += t[1] ? -1 : 1;
    trovati.push(html.slice(inizio, t ? t.index : html.length));
  }
  return trovati;
}

/** Date dai dati strutturati della pagina (JSON-LD), per indirizzo della notizia. */
function dateStrutturate(html: string, base: string): Map<string, string> {
  const date = new Map<string, string>();
  const visita = (x: unknown) => {
    if (!x || typeof x !== 'object') return;
    const o = x as Record<string, unknown>;
    if (typeof o.url === 'string' && typeof o.datePublished === 'string') {
      const u = indirizzoWeb(o.url, base);
      const d = dataIso(o.datePublished);
      if (u && d) date.set(u.href, d);
    }
    Object.values(o).forEach(visita);
  };
  for (const [, blocco] of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visita(JSON.parse(blocco));
    } catch { /* dati strutturati rotti: la data resta sconosciuta */ }
  }
  return date;
}

export function leggiPagina(html: string, fonte: Fonte): Notizia[] {
  const base = fonte.indirizzo!;
  const percorso = new RegExp(fonte.link!);
  const date = dateStrutturate(html, base);
  const pulita = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const ancore = (frammento: string) =>
    [...frammento.matchAll(/<a\b[^>]*?\shref\s*=\s*(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi)]
      .map((m) => ({ url: indirizzoWeb(m[2], base), interno: m[3] }))
      .filter((a): a is { url: URL; interno: string } => !!a.url && percorso.test(a.url.pathname));
  const prima = (frammento: string, classe: string | undefined) => (classe ? elementi(frammento, classe)[0] : undefined);

  const notizie = new Map<string, Notizia>();
  const aggiungi = (link: string, titolo: string, data: string | null, testo: string) => {
    if (titolo && !notizie.has(link)) notizie.set(link, { titolo, link, data: data ?? date.get(link) ?? null, testo });
  };

  if (fonte.classeBlocco) {
    for (const blocco of elementi(pulita, fonte.classeBlocco)) {
      const data = prima(blocco, fonte.classeData);
      // Se la fonte ha una classe per la data, un blocco senza data non è una notizia.
      if (fonte.classeData && data === undefined) continue;
      const a = ancore(blocco)[0];
      if (!a) continue;
      aggiungi(a.url.href, inRiga(prima(blocco, fonte.classeTitolo) ?? a.interno),
        dataIso(data && inRiga(data)), testoDi(prima(blocco, fonte.classeTesto) ?? ''));
    }
  } else {
    for (const a of ancore(pulita)) {
      aggiungi(a.url.href, inRiga(prima(a.interno, fonte.classeTitolo) ?? a.interno), null, '');
    }
  }
  return [...notizie.values()];
}

// ---------------------------------------------------------------------------
// Filtro
// ---------------------------------------------------------------------------

function frasi(testo: string): string[] {
  return testo
    .replace(/’/g, '\'')
    // «D.S.», «sig. Rossi»: il punto non chiude la frase.
    .replace(/(?<![\p{L}\d])(\p{L})\./gu, '$1')
    .replace(/(?<![\p{L}])(sig|sigg|dott|prof|geom|avv|ing|rag|cav|comm)\./giu, '$1')
    .split(/\n|[.!?;]+(?=\s|$)/)
    .map((f) => f.trim())
    .filter(Boolean);
}

/** Parole trovate in una frase, se ha almeno un ruolo e una parola di cambio. */
function nellaFrase(frase: string): string[] {
  if (NUOVO_GIOCATORE.test(frase)) return [];
  const senzaContorno = frase.replace(CONTORNO, ' ');
  const ruoli = RUOLI.filter(([, r]) => r.test(senzaContorno)).map(([nome]) => nome);
  const cambi = CAMBI.filter(([, r]) => r.test(senzaContorno)).map(([nome]) => nome);
  return ruoli.length && cambi.length ? [...ruoli, ...cambi] : [];
}

/** Toglie dalla notizia i nomi da ignorare, solo per il filtro. */
function senzaNomi(n: Notizia, nomi: string[] = []): Notizia {
  const togli = (s: string) => nomi.reduce((t, nome) => t.split(new RegExp(nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')).join(' '), s);
  return { ...n, titolo: togli(n.titolo), testo: togli(n.testo) };
}

/** Null se la notizia non è un avviso, altrimenti le parole trovate. */
export function cercaCambio(n: Notizia): string[] | null {
  const nelTitolo = frasi(n.titolo).flatMap(nellaFrase);
  if (!nelTitolo.length && (TITOLI_DA_SCARTARE.some((r) => r.test(n.titolo)) || TABELLINO.test(n.testo))) return null;
  const trovate = new Set([...nelTitolo, ...frasi(n.testo).flatMap(nellaFrase)]);
  if (!trovate.size) return null;
  // Prima i ruoli, poi le parole di cambio.
  return [...new Set([...RUOLI, ...CAMBI].map(([nome]) => nome))].filter((nome) => trovate.has(nome));
}

// ---------------------------------------------------------------------------
// robots.txt
// ---------------------------------------------------------------------------

export interface RegoleRobots {
  /** Un gruppo per «*» e uno per il nostro programma: basta che uno vieti. */
  gruppi: { consenti: boolean; schema: string }[][];
  attesaSecondi: number;
}

const NOSTRO_NOME = USER_AGENT.split('/')[0].toLowerCase();

export function regoleRobots(testo: string): RegoleRobots {
  const tutti: RegoleRobots['gruppi'][number] = [];
  const noi: RegoleRobots['gruppi'][number] = [];
  let attesaSecondi = 0;
  let agenti: string[] = [];
  let dentroRegole = false;
  for (const riga of testo.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const m = /^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/.exec(riga.replace(/#.*$/, ''));
    if (!m) continue;
    const chiave = m[1].toLowerCase();
    const valore = m[2];
    if (chiave === 'user-agent') {
      if (dentroRegole) agenti = [];
      dentroRegole = false;
      agenti.push(valore.toLowerCase());
      continue;
    }
    if (chiave !== 'allow' && chiave !== 'disallow' && chiave !== 'crawl-delay') continue;
    dentroRegole = true;
    const perTutti = agenti.includes('*');
    const perNoi = agenti.some((a) => a !== '*' && a.startsWith(NOSTRO_NOME));
    if (!perTutti && !perNoi) continue;
    if (chiave === 'crawl-delay') {
      attesaSecondi = Math.max(attesaSecondi, Number(valore) || 0);
    } else if (valore) {
      const regola = { consenti: chiave === 'allow', schema: valore };
      if (perTutti) tutti.push(regola);
      if (perNoi) noi.push(regola);
    }
  }
  return { gruppi: [tutti, noi], attesaSecondi };
}

/** Confronto con «*» e «$» senza espressioni regolari (il file arriva da fuori). */
function corrisponde(schema: string, percorso: string): boolean {
  const fino = schema.endsWith('$');
  const pezzi = (fino ? schema.slice(0, -1) : schema).split('*');
  if (!percorso.startsWith(pezzi[0])) return false;
  let da = pezzi[0].length;
  for (let i = 1; i < pezzi.length; i++) {
    if (fino && i === pezzi.length - 1) return percorso.length - pezzi[i].length >= da && percorso.endsWith(pezzi[i]);
    const j = percorso.indexOf(pezzi[i], da);
    if (j < 0) return false;
    da = j + pezzi[i].length;
  }
  return !fino || da === percorso.length;
}

/** Vale la regola più lunga; a parità vince Allow. */
export function permesso(regole: RegoleRobots, indirizzo: string): boolean {
  const u = new URL(indirizzo);
  const percorso = u.pathname + u.search;
  return regole.gruppi.every((gruppo) => {
    const [migliore] = gruppo
      .filter((r) => corrisponde(r.schema, percorso))
      .sort((a, b) => b.schema.length - a.schema.length || Number(b.consenti) - Number(a.consenti));
    return !migliore || migliore.consenti;
  });
}

// ---------------------------------------------------------------------------
// Rete: una richiesta per volta, con pause; `scarica` è sostituibile nei test
// ---------------------------------------------------------------------------

export interface Risposta { stato: number; testo: string; destinazione?: string }

export interface Accesso {
  scarica: (indirizzo: string) => Promise<Risposta>;
  attendi: (ms: number) => Promise<void>;
  adesso: () => number;
}

export const accessoVero: Accesso = {
  adesso: () => Date.now(),
  attendi: (ms) => new Promise((r) => setTimeout(r, ms)),
  scarica: async (indirizzo) => {
    // I rimandi si seguono a mano: ogni passo va controllato (fonti vietate e robots).
    const r = await fetch(indirizzo, {
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    const byte = await r.arrayBuffer();
    const inizio = new TextDecoder('latin1').decode(byte.slice(0, 2000));
    const codifica = /charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1]
      ?? /(?:charset|encoding)=["']?([\w-]+)/i.exec(inizio)?.[1] ?? 'utf-8';
    let decodificatore: TextDecoder;
    try {
      decodificatore = new TextDecoder(codifica);
    } catch {
      decodificatore = new TextDecoder();
    }
    const destinazione = r.headers.get('location');
    return { stato: r.status, testo: decodificatore.decode(byte), ...(destinazione ? { destinazione } : {}) };
  },
};

const sito = (indirizzo: string) => new URL(indirizzo).hostname.replace(/^www\./, '');

/** Il sito non ha risposto (connessione, tempo scaduto, errore del server). */
export class NonRaggiunto extends Error {}
/** La richiesta non si fa: robots, fonte vietata, troppi rimandi. */
export class Saltato extends Error {}

export function creaRete(accesso: Accesso = accessoVero) {
  const ultima = new Map<string, number>();
  const pause = new Map<string, number>();
  const robots = new Map<string, RegoleRobots>();

  /** Una GET rispettando la pausa del sito; se la connessione fallisce riprova una volta. */
  async function richiesta(indirizzo: string): Promise<Risposta> {
    let motivo = '';
    for (let tentativo = 0; tentativo < 2; tentativo++) {
      const s = sito(indirizzo);
      const attesa = (ultima.get(s) ?? -Infinity) + Math.max(3000, pause.get(s) ?? 0) - accesso.adesso();
      if (attesa > 0) await accesso.attendi(attesa);
      try {
        const r = await accesso.scarica(indirizzo);
        if (r.stato < 500) return r;
        motivo = `errore del server, HTTP ${r.stato}`;
      } catch (e) {
        motivo = (e as Error).name === 'TimeoutError' ? 'nessuna risposta entro 15 secondi' : 'errore di connessione';
      } finally {
        ultima.set(s, accesso.adesso());
      }
    }
    throw new NonRaggiunto(motivo);
  }

  async function segui(indirizzo: string, controlla: (u: string) => Promise<void>): Promise<Risposta> {
    let qui = indirizzo;
    for (let salto = 0; salto < 5; salto++) {
      if (vietata(qui)) throw new Saltato('il sito rimanda a una fonte vietata');
      await controlla(qui);
      const r = await richiesta(qui);
      if (r.stato < 300 || r.stato >= 400 || !r.destinazione) return r;
      qui = new URL(r.destinazione, qui).href;
    }
    throw new Saltato('troppi rimandi');
  }

  async function regoleDi(indirizzo: string): Promise<RegoleRobots> {
    const origine = new URL(indirizzo).origin;
    let regole = robots.get(origine);
    if (!regole) {
      const r = await segui(`${origine}/robots.txt`, async () => {});
      if (r.stato === 200) regole = regoleRobots(r.testo);
      else if (r.stato === 404 || r.stato === 410) regole = { gruppi: [], attesaSecondi: 0 };
      else throw new Saltato(`robots.txt non leggibile (HTTP ${r.stato})`);
      robots.set(origine, regole);
      pause.set(sito(indirizzo), Math.min(regole.attesaSecondi, 30) * 1000);
    }
    return regole;
  }

  return {
    leggi: (indirizzo: string) => segui(indirizzo, async (u) => {
      if (!permesso(await regoleDi(u), u)) throw new Saltato(`il robots.txt vieta ${new URL(u).pathname}${new URL(u).search}`);
    }),
  };
}

// ---------------------------------------------------------------------------
// Ascolto
// ---------------------------------------------------------------------------

export interface Avviso { club: string; data: string | null; titolo: string; link: string; parole: string[] }

export interface StatoFonte {
  club: string;
  esito: 'letto' | 'da controllare' | 'saltato' | 'non raggiunto' | 'spenta';
  dettaglio: string;
}

/** Notizie già viste: indirizzo → giorno in cui è stata vista. */
export type Visti = Record<string, string>;

export interface Esito {
  avvisi: Avviso[];
  stati: StatoFonte[];
  /** Notizie esaminate in questo lancio (nuove, o dalla data chiesta). */
  lette: number;
  visti: Visti;
  problemaDiConnessione: boolean;
}

const MAX_PAGINE = 8;

/** Telefoni ed email non entrano nei file, nemmeno se stanno in un titolo. */
const senzaRecapiti = (s: string) => s
  .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[recapito tolto]')
  .replace(/(?<![\w.])(?:\+39[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{3,4}(?!\w)/g, '[recapito tolto]');

export async function ascolta(
  fonti: Fonte[],
  rete: ReturnType<typeof creaRete>,
  { visti, dal, oggi = giorno.format(new Date()) }: { visti: Visti; dal?: string; oggi?: string },
): Promise<Esito> {
  const avvisi: Avviso[] = [];
  const stati: StatoFonte[] = [];
  const nuoviVisti: Visti = { ...visti };
  let lette = 0;
  const sitiVisti = new Set(Object.keys(visti).map(sito));

  for (const fonte of fonti) {
    const { club } = fonte;
    if (fonte.tipo === 'spenta') {
      stati.push({ club, esito: 'spenta', dettaglio: fonte.motivo! });
      continue;
    }
    const notizie = new Map<string, Notizia>();
    let nota = '';
    // Lancio normale di un club già letto in passato: in memoria c'è almeno una notizia del suo sito.
    const giaLetto = !dal && sitiVisti.has(sito(fonte.indirizzo!));
    const aPagine = fonte.tipo === 'rss' && !!fonte.pagine;
    let arrivati = false; // a una notizia già vista, o in fondo a quello che il sito pubblica
    let rimandato = false; // una pagina non ha risposto: il club si riprova tutto al prossimo lancio
    try {
      const ultimaPagina = aPagine && (dal || giaLetto) ? MAX_PAGINE : 1;
      for (let pagina = 1; pagina <= ultimaPagina; pagina++) {
        const indirizzo = new URL(fonte.indirizzo!);
        if (pagina > 1) indirizzo.searchParams.set('paged', String(pagina));
        let trovate: Notizia[];
        try {
          const r = await rete.leggi(indirizzo.href);
          // Oltre l'ultima pagina WordPress risponde 404.
          if (pagina > 1 && r.stato === 404) {
            arrivati = true;
            break;
          }
          if (r.stato !== 200) throw new Saltato(`errore HTTP ${r.stato}`);
          trovate = fonte.tipo === 'rss' ? leggiRss(r.testo, fonte.indirizzo!) : leggiPagina(r.testo, fonte);
        } catch (e) {
          if (pagina === 1 || !(e instanceof Saltato || e instanceof NonRaggiunto)) throw e;
          nota = `; pagina ${pagina} non letta (${e.message})`;
          rimandato = !dal && e instanceof NonRaggiunto;
          break;
        }
        const nuove = trovate.filter((n) => !notizie.has(n.link));
        for (const n of nuove) notizie.set(n.link, n);
        if (!dal && (trovate.some((n) => n.link in visti) || (pagina > 1 && !trovate.length))) {
          arrivati = true;
          break;
        }
        // Ci si ferma se la pagina non aggiunge nulla o è già tutta prima della data chiesta.
        if (!nuove.length || (dal && nuove.every((n) => n.data !== null && n.data < dal))) break;
        if (pagina === MAX_PAGINE && dal) nota = `; raggiunte ${MAX_PAGINE} pagine, forse non si arriva a ${dal}`;
      }
    } catch (e) {
      if (e instanceof NonRaggiunto) stati.push({ club, esito: 'non raggiunto', dettaglio: e.message });
      else if (e instanceof Saltato) stati.push({ club, esito: 'saltato', dettaglio: e.message });
      else stati.push({ club, esito: 'da controllare', dettaglio: `lettura fallita: ${(e as Error).message}` });
      continue;
    }

    if (!notizie.size) {
      stati.push({ club, esito: 'da controllare', dettaglio: 'nessuna notizia riconosciuta: il sito potrebbe essere cambiato' });
      continue;
    }
    const daEsaminare = [...notizie.values()].filter((n) => (dal ? n.data === null || n.data >= dal : !(n.link in visti)));
    for (const n of daEsaminare) {
      const parole = cercaCambio(senzaNomi(n, fonte.ignora));
      if (parole) avvisi.push({ club, data: n.data, titolo: senzaRecapiti(n.titolo), link: n.link, parole });
      // La rilettura da una data non cambia la memoria.
      if (!dal && !rimandato) nuoviVisti[n.link] = oggi;
    }
    lette += daEsaminare.length;
    if (giaLetto && !arrivati) nota += `; possibili notizie perse${rimandato ? ', si riprova al prossimo lancio' : ''}`;
    stati.push({ club, esito: 'letto', dettaglio: `${daEsaminare.length} notizie ${dal ? `dal ${dal}` : 'nuove'}${nota}` });
  }

  const accese = fonti.filter((f) => f.tipo !== 'spenta').length;
  const mute = stati.filter((s) => s.esito === 'non raggiunto').length;
  // Ordine: per club come nell'elenco, poi dalla notizia più recente.
  const posto = new Map(fonti.map((f, i) => [f.club, i]));
  avvisi.sort((a, b) => posto.get(a.club)! - posto.get(b.club)! || (b.data ?? '').localeCompare(a.data ?? ''));
  return { avvisi, stati, lette, visti: nuoviVisti, problemaDiConnessione: mute * 2 > accese };
}

// ---------------------------------------------------------------------------
// avvisi.md
// ---------------------------------------------------------------------------

export const AVVISO_CONNESSIONE = 'Più di metà dei siti non risponde: il problema è probabilmente la connessione del Mac. Riprova più tardi.';

/** Il titolo arriva da fuori: non deve diventare markup. */
const pulito = (s: string) => s.replace(/[\\`*_[\]<>|]/g, '\\$&');
const collegamento = (s: string) => s.replace(/\(/g, '%28').replace(/\)/g, '%29');

/** La sezione di un lancio (la più recente va in cima al file). */
export function componiSezione(esito: Esito, { adesso, dal }: { adesso: Date; dal?: string }): string {
  const quando = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(adesso);
  const righe = [
    `## ${quando} · ${dal ? `rilettura dal ${dal}` : 'novità'}`,
    '',
    `${esito.avvisi.length} avvisi su ${esito.lette} notizie esaminate. Sono segnalazioni da controllare, non cambi confermati.`,
  ];
  if (esito.problemaDiConnessione) righe.push('', `**Attenzione.** ${AVVISO_CONNESSIONE}`);
  for (const club of new Set(esito.avvisi.map((a) => a.club))) {
    const suoi = esito.avvisi.filter((a) => a.club === club);
    righe.push('', `### ${club} (${suoi.length})`, '');
    for (const a of suoi) {
      righe.push(`- ${a.data ?? 'senza data'} · [${pulito(a.titolo)}](${collegamento(a.link)}) · parole: ${a.parole.join(', ')}`);
    }
  }
  righe.push('', 'Fonti:', '');
  for (const s of esito.stati) righe.push(`- ${s.club}: ${s.esito} (${s.dettaglio})`);
  return righe.join('\n') + '\n';
}
