/**
 * Istantanea della classifica da Wikipedia in italiano (API MediaWiki): logica testabile senza rete.
 * Il punto d'ingresso è scripts/classifica.ts; qui niente node:fs, e la rete passa da una funzione
 * `chiedi` che i test sostituiscono con risposte finte.
 *
 * Regola generale: se qualcosa non torna (voce o sezione assente, tabella non riconosciuta, nome senza
 * corrispondenza, conti sbagliati) si lancia ErroreClassifica con un messaggio in italiano. Lo script
 * allora si ferma senza scrivere nulla.
 */
import type { FileClassifica } from '../../src/data/formatoFile.ts';
import type { RigaClassifica } from '../../src/domain/types.ts';

export const USER_AGENT = 'ChiEChiDemo/0.1 (https://github.com/giorgenzo/chi_e_chi)';
export const API = 'https://it.wikipedia.org/w/api.php';
export const LICENZA = 'CC BY-SA 4.0';
export const LICENZA_URL = 'https://creativecommons.org/licenses/by-sa/4.0/deed.it';

/** Una classifica da scaricare (una voce di scripts/classifica-voci.json). */
export interface VoceClassifica {
  /** Nome del file in src/data/demo/classifiche/. */
  file: string;
  competizioneId: string;
  gironeId?: string;
  /** Titolo ESATTO della voce di it.wikipedia. */
  titolo: string;
  /** Titoli delle sezioni dal più esterno al più interno, es. ["Girone A", "Classifica"]. */
  sezione: string[];
  clubAttesi: number;
  /** Nome usato da Wikipedia → id del club dell'app. */
  corrispondenze: Record<string, string>;
  /** Errori noti della voce (nome usato da Wikipedia → correzione), dichiarati con il loro motivo. */
  correzioni?: Record<string, Correzione>;
}

/** Una correzione dichiarata per una riga della voce, in due forme. */
export type Correzione = CorrezionePunti | ContiVerificati;

interface CorrezioneDichiarata {
  /** I punti che la voce riporta: se cambiano, la correzione non si applica più. */
  inTabella: number;
  motivo: string;
  /** Link delle fonti lette a mano: almeno due, di domini diversi (vedi `controllaCorrezioni`). */
  fonti?: string[];
}

/** I punti della voce sono sbagliati: si usano quelli giusti. */
export interface CorrezionePunti extends CorrezioneDichiarata {
  punti: number;
  contiVerificati?: never;
}

/**
 * Punti, posizione e partite giocate della voce sono giusti (confermati dalle fonti), sbagliate solo
 * vittorie, pareggi o sconfitte: per quella riga non si fa il controllo 3 × V + N.
 * Vale solo finché la voce riporta gli stessi punti, giocate e posizione.
 */
export interface ContiVerificati extends CorrezioneDichiarata {
  contiVerificati: true;
  giocate: number;
  posizione: number;
  /** Solo se anche le due fonti li danno: sostituiscono quelli della voce e il controllo si fa. */
  vnp?: { vinte: number; pareggiate: number; perse: number };
}

export class ErroreClassifica extends Error {
  constructor(messaggio: string) {
    super(messaggio);
    this.name = 'ErroreClassifica';
  }
}

// ---------------------------------------------------------------------------
// HTML: poche funzioni, niente librerie
// ---------------------------------------------------------------------------

const ENTITA: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', minus: '−', ndash: '–' };

export function decodificaEntita(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tutto, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : tutto;
    }
    return ENTITA[e.toLowerCase()] ?? tutto;
  });
}

/** Testo visibile di un frammento HTML: senza tag, entità decodificate, spazi compattati. */
export function testo(html: string): string {
  return decodificaEntita(html.replace(/<[^>]*>/g, ' ')).replace(/[\s ]+/g, ' ').trim();
}

/** Toglie i blocchi <sup>…</sup> (note e riferimenti). */
const senzaSup = (html: string) => html.replace(/<sup\b[\s\S]*?<\/sup>/gi, ' ');

interface Cella { tag: 'th' | 'td'; attributi: string; html: string }

function righeDellaTabella(tabella: string): Cella[][] {
  const righe: Cella[][] = [];
  for (const m of tabella.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const celle: Cella[] = [];
    for (const c of m[1].matchAll(/<(th|td)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      celle.push({ tag: c[1].toLowerCase() as 'th' | 'td', attributi: c[2], html: c[3] });
    }
    if (celle.length > 0) righe.push(celle);
  }
  return righe;
}

// ---------------------------------------------------------------------------
// Sezioni
// ---------------------------------------------------------------------------

export interface Sezione { index: string; level: string | number; line: string }

/**
 * Indice della sezione che segue il percorso di titoli (es. ["Girone A", "Classifica"]).
 * Ogni passo cerca un titolo identico dentro la sezione trovata al passo prima.
 */
export function trovaSezione(sezioni: Sezione[], percorso: string[], titoloVoce: string): string {
  let inizio = 0;
  let fine = sezioni.length;
  let trovata: Sezione | undefined;
  for (const nome of percorso) {
    const candidate = sezioni.slice(inizio, fine)
      .map((s, i) => ({ s, i: inizio + i }))
      .filter(({ s }) => testo(s.line) === nome);
    const livelloMinimo = Math.min(...candidate.map(({ s }) => Number(s.level)));
    const migliori = candidate.filter(({ s }) => Number(s.level) === livelloMinimo);
    const dove = percorso.slice(0, percorso.indexOf(nome)).map((p) => `«${p}» ▸ `).join('');
    if (migliori.length === 0) {
      throw new ErroreClassifica(`Nella voce «${titoloVoce}» manca la sezione ${dove}«${nome}». La pagina è cambiata: controlla i titoli delle sezioni in scripts/classifica-voci.json.`);
    }
    if (migliori.length > 1) {
      throw new ErroreClassifica(`Nella voce «${titoloVoce}» ci sono ${migliori.length} sezioni ${dove}«${nome}»: non so quale usare. Precisa il percorso in scripts/classifica-voci.json.`);
    }
    const { s, i } = migliori[0];
    trovata = s;
    // La sezione successiva al passo dopo va cercata solo nelle sue sottosezioni.
    inizio = i + 1;
    fine = sezioni.findIndex((x, j) => j > i && Number(x.level) <= Number(s.level));
    if (fine < 0) fine = sezioni.length;
  }
  if (!trovata) throw new ErroreClassifica(`Percorso di sezione vuoto per la voce «${titoloVoce}».`);
  return String(trovata.index);
}

// ---------------------------------------------------------------------------
// Tabella della classifica
// ---------------------------------------------------------------------------

/** Una riga come la scrive Wikipedia, prima dell'abbinamento ai club dell'app. */
export interface RigaWiki {
  posizione: number;
  nome: string;
  punti: number;
  giocate: number;
  vinte?: number;
  pareggiate?: number;
  perse?: number;
  /** Punti di penalizzazione indicati accanto al nome, es. "(-2)". */
  penalita?: number;
}

type Colonna = 'posizione' | 'nome' | 'punti' | 'giocate' | 'vinte' | 'pareggiate' | 'perse';

/** Intestazioni riconosciute (testo o title dell'abbreviazione, in minuscolo e senza punto finale). */
const INTESTAZIONI: Record<Colonna, string[]> = {
  posizione: ['pos', 'posizione', '#'],
  nome: ['squadra', 'club'],
  punti: ['pt', 'pti', 'punti'],
  giocate: ['g', 'pg', 'giocate', 'partite giocate'],
  vinte: ['v', 'vinte', 'vittorie'],
  pareggiate: ['n', 'nulle', 'pareggiate', 'pareggi', 'x'],
  perse: ['p', 'perse', 'sconfitte'],
};

function colonnaDi(cella: Cella): Colonna | undefined {
  const t = testo(cella.html).toLowerCase().replace(/\.$/, '');
  const titolo = /<abbr\b[^>]*title="([^"]*)"/i.exec(cella.html)?.[1]?.toLowerCase();
  for (const [colonna, nomi] of Object.entries(INTESTAZIONI) as [Colonna, string[]][]) {
    if (nomi.includes(t) || (titolo && nomi.includes(titolo))) return colonna;
  }
  return undefined;
}

const numero = (s: string) => {
  const t = s.replace(/[−–]/g, '-').replace(/\s/g, '');
  return /^[+-]?\d+$/.test(t) ? Number(t) : NaN;
};

/** Legge la prima tabella "wikitable" che ha le colonne di una classifica. */
export function leggiTabella(html: string, titoloVoce: string): RigaWiki[] {
  const tabelle = [...html.matchAll(/<table\b[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
  for (const tabella of tabelle) {
    const righe = righeDellaTabella(tabella);
    const iIntestazione = righe.findIndex((r) => r.every((c) => c.tag === 'th'));
    if (iIntestazione < 0) continue;
    const intestazione = righe[iIntestazione];
    const indici = new Map<Colonna, number>();
    intestazione.forEach((c, i) => {
      const col = colonnaDi(c);
      if (col && !indici.has(col)) indici.set(col, i);
    });
    if (!(['posizione', 'nome', 'punti', 'giocate'] as Colonna[]).every((c) => indici.has(c))) continue;
    if (intestazione.some((c) => /\b(colspan|rowspan)=/i.test(c.attributi))) {
      throw new ErroreClassifica(`Voce «${titoloVoce}»: l'intestazione della classifica ha celle unite (colspan/rowspan), struttura non riconosciuta.`);
    }

    return righe.slice(iIntestazione + 1).map((celle, n) => {
      const dove = `Voce «${titoloVoce}», riga ${n + 1} della classifica`;
      if (celle.length !== intestazione.length) {
        throw new ErroreClassifica(`${dove}: ${celle.length} celle invece di ${intestazione.length}. La tabella è cambiata.`);
      }
      const cella = (c: Colonna) => (indici.has(c) ? celle[indici.get(c)!].html : undefined);
      const intero = (c: Colonna, obbligatorio: boolean) => {
        const h = cella(c);
        if (h === undefined) return undefined;
        const v = numero(testo(senzaSup(h)).replace(/\.$/, ''));
        if (Number.isNaN(v)) {
          if (!obbligatorio) return undefined;
          throw new ErroreClassifica(`${dove}: valore non numerico nella colonna "${c}" («${testo(h)}»).`);
        }
        return v;
      };
      const htmlNome = cella('nome')!;
      // Penalizzazione segnata accanto al nome, es. "Squadra (-2)" o "<sup>(-2)</sup>".
      const pen = /\(\s*[-−–]\s*(\d+)\s*(?:pt|punti)?\s*\)/i.exec(testo(htmlNome.replace(/<sup\b[^>]*class="[^"]*reference[^"]*"[\s\S]*?<\/sup>/gi, ' ')));
      const nome = testo(senzaSup(htmlNome)).replace(/\(\s*[-−–]\s*\d+\s*(?:pt|punti)?\s*\)/gi, '').trim();
      if (!nome) throw new ErroreClassifica(`${dove}: nome della squadra vuoto.`);
      return {
        posizione: intero('posizione', true)!,
        nome,
        punti: intero('punti', true)!,
        giocate: intero('giocate', true)!,
        vinte: intero('vinte', false),
        pareggiate: intero('pareggiate', false),
        perse: intero('perse', false),
        ...(pen ? { penalita: Number(pen[1]) } : {}),
      };
    });
  }
  throw new ErroreClassifica(`Voce «${titoloVoce}»: nella sezione non c'è una tabella di classifica riconoscibile (servono le colonne Pos., Squadra, Pt, G).`);
}

// ---------------------------------------------------------------------------
// Fonti delle correzioni
// ---------------------------------------------------------------------------

/** Mai dichiarabili come fonte: aggregatori di dati e siti di Lega. */
const FONTI_ESCLUSE =
  /(^|\.)(fotmob\.com|whoscored\.com|theanalyst\.com|lnd\.it|transfermarkt\.[a-z.]+|tuttocampo\.it|legaseriea\.it|legab\.it|lega-pro\.com|seriec\.com|sfl\.ch)$/;

/** La sola correzione dichiarata prima della regola delle due fonti (13/12/2026): resta com'era. */
const precedenteAllaRegola = (voce: VoceClassifica, nome: string, c: Correzione) =>
  voce.file === 'super-league.json' && nome === 'Sion' && !c.contiVerificati && c.inTabella === 29 && c.punti === 30;

/** Ogni correzione ha un motivo e almeno due fonti di domini diversi, nessuna tra quelle escluse. */
export function controllaCorrezioni(voci: VoceClassifica[]): void {
  for (const voce of voci) {
    for (const [nome, c] of Object.entries(voce.correzioni ?? {})) {
      if (precedenteAllaRegola(voce, nome, c)) continue;
      const dove = `Correzione di «${nome}» in ${voce.file}`;
      if (!c.motivo?.trim()) throw new ErroreClassifica(`${dove}: manca il motivo.`);
      const domini = new Set<string>();
      for (const fonte of c.fonti ?? []) {
        const url = URL.canParse(fonte) ? new URL(fonte) : undefined;
        if (!url || !/^https?:$/.test(url.protocol)) throw new ErroreClassifica(`${dove}: «${fonte}» non è un indirizzo web.`);
        const host = url.hostname.toLowerCase();
        if (FONTI_ESCLUSE.test(host)) throw new ErroreClassifica(`${dove}: ${host} non si può dichiarare come fonte.`);
        domini.add(host.split('.').slice(-2).join('.'));
      }
      if (domini.size < 2) {
        throw new ErroreClassifica(`${dove}: servono in "fonti" almeno due indirizzi di domini diversi, letti a mano.`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Controlli e abbinamento
// ---------------------------------------------------------------------------

export interface EsitoControlli {
  righe: RigaClassifica[];
  /** Cose da guardare a occhio che non fermano lo script (es. G ≠ V + N + P). */
  avvisi: string[];
  /** Penalizzazioni applicate nel controllo dei punti. */
  penalizzazioni: string[];
  /** Correzioni dichiarate e applicate a questa versione della voce. */
  correzioni: string[];
}

/**
 * Controlla la tabella e abbina i nomi ai club dell'app.
 * Si ferma se: numero di club diverso dall'atteso, nome senza corrispondenza o ripetuto, club fuori
 * dalla competizione, posizioni non in ordine, punti ≠ 3 × V + N (meno la penalizzazione indicata nella
 * tabella accanto al nome). Le sole correzioni ammesse sono quelle dichiarate in `voce.correzioni`
 * (con `contiVerificati` il controllo dei punti si salta per quella sola riga).
 * Posizione nell'app = indice della riga + 1, nell'ordine della tabella. La posizione scritta nella
 * fonte serve solo al controllo dell'ordine (a pari punti Wikipedia può ripeterla).
 */
export function controllaEAbbina(voce: VoceClassifica, lette: RigaWiki[], clubDellaCompetizione: string[]): EsitoControlli {
  const v = `Voce «${voce.titolo}»`;
  const avvisi: string[] = [];
  const penalizzazioni: string[] = [];
  const correzioni: string[] = [];

  // Le correzioni si applicano prima dei controlli: i conti devono tornare anche dopo.
  const senzaContoPunti = new Set<string>();
  const scadute = new Set<string>();
  const righe = lette.map((r, i) => {
    const c = voce.correzioni?.[r.nome];
    if (!c) return r;
    const nonVale = (perche: string) => {
      scadute.add(r.nome);
      avvisi.push(`«${r.nome}»: ${perche} non si applica più (toglila da scripts/classifica-voci.json)`);
      return r;
    };
    if (c.contiVerificati) {
      if (r.punti !== c.inTabella || r.giocate !== c.giocate || i + 1 !== c.posizione) {
        return nonVale(
          `la fonte ora dà ${r.punti} punti, ${r.giocate} giocate, riga ${i + 1}: la correzione «conti verificati» ` +
          `(${c.inTabella} punti, ${c.giocate} giocate, riga ${c.posizione})`,
        );
      }
      if (r.vinte !== undefined && r.pareggiate !== undefined && 3 * r.vinte + r.pareggiate - (r.penalita ?? 0) === r.punti) {
        avvisi.push(`«${r.nome}»: ora i conti della voce tornano, la correzione si può togliere da scripts/classifica-voci.json`);
      }
      correzioni.push(
        `«${r.nome}»: ${r.punti} punti, ${r.giocate} giocate e posizione ${c.posizione} confermati ` +
        `(${c.motivo}; fonti: ${(c.fonti ?? []).join(' e ')})`,
      );
      if (c.vnp) return { ...r, ...c.vnp };
      senzaContoPunti.add(r.nome);
      return r;
    }
    if (r.punti !== c.inTabella) return nonVale(`la fonte ora dà ${r.punti} punti, la correzione ${c.inTabella} → ${c.punti}`);
    correzioni.push(`«${r.nome}»: ${c.punti} punti invece dei ${c.inTabella} della voce (${c.motivo})`);
    return { ...r, punti: c.punti };
  });

  if (righe.length !== voce.clubAttesi) {
    throw new ErroreClassifica(`${v}: la classifica ha ${righe.length} club, ne aspettavo ${voce.clubAttesi}.`);
  }

  const partecipanti = new Set(clubDellaCompetizione);
  const visti = new Set<string>();
  const uscita: RigaClassifica[] = righe.map((r, i) => {
    const clubId = voce.corrispondenze[r.nome];
    if (!clubId) {
      throw new ErroreClassifica(`${v}: il nome «${r.nome}» non è nella tabella di corrispondenza (scripts/classifica-voci.json). Aggiungilo con l'id del club dell'app.`);
    }
    if (!partecipanti.has(clubId)) {
      throw new ErroreClassifica(`${v}: «${r.nome}» corrisponde a "${clubId}", che nell'app non partecipa a questa competizione o girone.`);
    }
    if (visti.has(clubId)) throw new ErroreClassifica(`${v}: il club "${clubId}" compare due volte.`);
    visti.add(clubId);

    // Posizioni della fonte: 1…N, con le parità ammesse solo a pari punti.
    const prima = righe[i - 1];
    const ok = i === 0
      ? r.posizione === 1
      : r.posizione === i + 1 || (r.posizione === prima.posizione && r.punti === prima.punti);
    if (!ok) throw new ErroreClassifica(`${v}: posizione ${r.posizione} di «${r.nome}» fuori ordine (riga ${i + 1}).`);
    if (prima && r.punti > prima.punti) throw new ErroreClassifica(`${v}: «${r.nome}» ha più punti della squadra che lo precede.`);

    // Punti = 3 × vittorie + pareggi − penalizzazione.
    if (!senzaContoPunti.has(r.nome) && r.vinte !== undefined && r.pareggiate !== undefined) {
      const penalita = r.penalita ?? 0;
      const attesi = 3 * r.vinte + r.pareggiate - penalita;
      if (r.punti !== attesi) {
        throw new ErroreClassifica(
          `${v}: i punti di «${r.nome}» non tornano: in tabella ${r.punti}, ma 3 × ${r.vinte} + ${r.pareggiate}` +
          `${penalita ? ` − ${penalita}` : ''} = ${attesi}. Va corretta la fonte, oppure si dichiara la correzione (con il motivo) in scripts/classifica-voci.json.` +
          (scadute.has(r.nome) ? ' La correzione dichiarata per questa riga non si applica più.' : ''),
        );
      }
      if (penalita) penalizzazioni.push(`«${r.nome}»: ${penalita} punti di penalizzazione`);
      if (r.perse !== undefined && r.vinte + r.pareggiate + r.perse !== r.giocate) {
        avvisi.push(`«${r.nome}»: giocate ${r.giocate}, ma V + N + P = ${r.vinte + r.pareggiate + r.perse} (controlla la voce)`);
      }
    }
    return { clubId, posizione: i + 1, punti: r.punti, giocate: r.giocate };
  });

  for (const id of partecipanti) {
    if (!visti.has(id)) throw new ErroreClassifica(`${v}: il club "${id}" dell'app non compare nella classifica.`);
  }
  return { righe: uscita, avvisi, penalizzazioni, correzioni };
}

// ---------------------------------------------------------------------------
// File di uscita
// ---------------------------------------------------------------------------

/** Data della versione nel fuso di Roma (AAAA-MM-GG). */
export function dataVersione(timestamp: string): string {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) throw new ErroreClassifica(`Data della versione non valida: «${timestamp}».`);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function linkVersione(titolo: string, revid: number): string {
  return `https://it.wikipedia.org/w/index.php?title=${encodeURIComponent(titolo.replace(/ /g, '_'))}&oldid=${revid}`;
}

export interface Revisione { revid: number; timestamp: string }

export function fileClassifica(
  voce: VoceClassifica, stagione: string, righe: RigaClassifica[], rev: Revisione, correzioni: string[] = [],
): FileClassifica {
  return {
    _nota:
      `Istantanea della classifica dalla voce «${voce.titolo}» di Wikipedia in italiano (versione ${rev.revid}). ` +
      `Questo file è distribuito con licenza ${LICENZA} (${LICENZA_URL}), come la fonte; i dati inventati della demo stanno in altri file. ` +
      `Dati rielaborati: posizioni rinumerate 1..N nell'ordine della tabella; a pari punti la voce può ripeterle. ` +
      (correzioni.length ? `Correzioni rispetto alla voce: ${correzioni.join('; ')}. ` : '') +
      `Scritto da scripts/classifica.ts (npm run classifica): non modificare a mano.`,
    competizioneId: voce.competizioneId,
    stagione,
    ...(voce.gironeId ? { gironeId: voce.gironeId } : {}),
    righe,
    attribuzione: {
      fonte: 'Wikipedia in italiano',
      titolo: voce.titolo,
      url: linkVersione(voce.titolo, rev.revid),
      revid: rev.revid,
      dataVersione: dataVersione(rev.timestamp),
      licenza: LICENZA,
      licenzaUrl: LICENZA_URL,
    },
  };
}

// ---------------------------------------------------------------------------
// Rete (API MediaWiki): `chiedi` è iniettabile, così i test non usano la rete
// ---------------------------------------------------------------------------

export type Chiedi = (parametri: Record<string, string>) => Promise<unknown>;

/** Implementazione vera: GET sull'API con lo User-Agent del progetto (nessuna email). */
export function chiediAWikipedia(pausaMs = 500): Chiedi {
  let ultima = 0;
  return async (parametri) => {
    const attesa = ultima + pausaMs - Date.now();
    if (attesa > 0) await new Promise((r) => setTimeout(r, attesa));
    const url = new URL(API);
    for (const [k, v] of Object.entries({ ...parametri, format: 'json', formatversion: '2' })) url.searchParams.set(k, v);
    let risposta: Response;
    try {
      risposta = await fetch(url, { headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT } });
    } catch (e) {
      throw new ErroreClassifica(`Wikipedia non risponde (${(e as Error).message}). Controlla la connessione e riprova.`);
    } finally {
      ultima = Date.now();
    }
    if (!risposta.ok) throw new ErroreClassifica(`Wikipedia ha risposto con errore HTTP ${risposta.status}.`);
    return risposta.json();
  };
}

interface RispostaQuery {
  error?: { info?: string };
  query?: { pages?: { title: string; missing?: boolean; invalid?: boolean; redirect?: boolean; revisions?: { revid: number; timestamp: string }[] }[] };
}
interface RispostaParse { error?: { info?: string }; parse?: { revid?: number; sections?: Sezione[]; text?: string } }

/** Versione corrente della voce (revid e data). Si ferma se la voce non esiste o è un redirect. */
export async function revisioneCorrente(chiedi: Chiedi, titolo: string): Promise<Revisione> {
  const r = (await chiedi({ action: 'query', titles: titolo, prop: 'info|revisions', rvprop: 'ids|timestamp' })) as RispostaQuery;
  if (r.error) throw new ErroreClassifica(`Errore dell'API per la voce «${titolo}»: ${r.error.info ?? 'sconosciuto'}.`);
  const p = r.query?.pages?.[0];
  if (!p || p.missing || p.invalid) throw new ErroreClassifica(`La voce «${titolo}» non esiste su it.wikipedia. Controlla il titolo esatto in scripts/classifica-voci.json.`);
  if (p.title !== titolo) throw new ErroreClassifica(`La voce trovata si chiama «${p.title}», non «${titolo}». Serve il titolo esatto.`);
  if (p.redirect) throw new ErroreClassifica(`La voce «${titolo}» è un rimando (redirect) a un'altra pagina: usa il titolo della voce vera.`);
  const rev = p.revisions?.[0];
  if (!rev?.revid || !rev.timestamp) throw new ErroreClassifica(`La voce «${titolo}» non ha una versione leggibile.`);
  return { revid: rev.revid, timestamp: rev.timestamp };
}

/** Scarica e controlla una classifica, leggendo sempre la stessa versione (oldid) della voce. */
export async function scaricaClassifica(
  chiedi: Chiedi, voce: VoceClassifica, stagione: string, clubDellaCompetizione: string[],
): Promise<{ file: FileClassifica; avvisi: string[]; penalizzazioni: string[]; correzioni: string[]; revisione: Revisione }> {
  const revisione = await revisioneCorrente(chiedi, voce.titolo);
  const oldid = String(revisione.revid);

  const s = (await chiedi({ action: 'parse', oldid, prop: 'sections' })) as RispostaParse;
  if (s.error || !s.parse?.sections) throw new ErroreClassifica(`Non riesco a leggere le sezioni della voce «${voce.titolo}»: ${s.error?.info ?? 'risposta vuota'}.`);
  const indice = trovaSezione(s.parse.sections, voce.sezione, voce.titolo);

  const t = (await chiedi({ action: 'parse', oldid, section: indice, prop: 'text', disableeditsection: '1' })) as RispostaParse;
  if (t.error || typeof t.parse?.text !== 'string') throw new ErroreClassifica(`Non riesco a leggere la sezione «${voce.sezione.join(' ▸ ')}» della voce «${voce.titolo}».`);

  const righe = leggiTabella(t.parse.text, voce.titolo);
  const esito = controllaEAbbina(voce, righe, clubDellaCompetizione);
  return {
    file: fileClassifica(voce, stagione, esito.righe, revisione, esito.correzioni),
    avvisi: esito.avvisi, penalizzazioni: esito.penalizzazioni, correzioni: esito.correzioni, revisione,
  };
}

// ---------------------------------------------------------------------------
// Tutte le voci
// ---------------------------------------------------------------------------

export type ClassificaScaricata = Awaited<ReturnType<typeof scaricaClassifica>>;
export interface VoceSaltata { voce: VoceClassifica; motivo: string }

/**
 * Scarica tutte le voci, in sequenza. Di norma è tutto o niente: al primo ErroreClassifica si lancia.
 * Con `saltaErrori` la voce che non supera i controlli finisce tra le `saltate` e le altre proseguono.
 * Gli errori di altro tipo (di programma) si lanciano sempre.
 */
export async function scaricaTutte(
  chiedi: Chiedi, voci: VoceClassifica[], stagione: string,
  clubDi: (voce: VoceClassifica) => string[], opzioni: { saltaErrori?: boolean } = {},
): Promise<{ pronte: (ClassificaScaricata & { voce: VoceClassifica })[]; saltate: VoceSaltata[] }> {
  // Una correzione dichiarata male ferma tutto, anche con `saltaErrori`.
  controllaCorrezioni(voci);
  const pronte: (ClassificaScaricata & { voce: VoceClassifica })[] = [];
  const saltate: VoceSaltata[] = [];
  for (const voce of voci) {
    try {
      pronte.push({ voce, ...(await scaricaClassifica(chiedi, voce, stagione, clubDi(voce))) });
    } catch (e) {
      if (!opzioni.saltaErrori || !(e instanceof ErroreClassifica)) throw e;
      saltate.push({ voce, motivo: e.message });
    }
  }
  return { pronte, saltate };
}
