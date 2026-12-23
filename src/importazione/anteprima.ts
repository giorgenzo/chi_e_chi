// Che cosa succederebbe importando: ogni riga del file finisce in una categoria, e quelle che entrano diventano
// Proposte di cambio. Qui non si scrive niente. Regole: gestione/import/TEMPLATE-IMPORT.md (repository privato).
import type { ContenutoProposta, FonteProposta, PersonaProposta, Proposta, PropostaNuova } from '../coda/tipi';
import { stagioneCorrente } from '../data/supabase/mappe';
import type { RigheTabelle, Tabelle } from '../data/supabase/righe';
import { nomeRuolo } from '../domain/etichette';
import { stagioneDellaData, stagioneValida } from '../domain/stagioni';
import { ErroreFile, type Colonna, type FileLetto, type RigaFile } from './lettura';
import {
  chiaveNome, indicePersone, leggiData, leggiNazionalita, leggiQualifica, riconosciRuolo, riconoscitoreClub,
} from './riconoscimento';
import { chiave, haRecapito, indirizzoDiContatto } from './testo';

/** Una riga come si vede nell'anteprima. */
export interface Voce {
  riga: number;
  testo: string;
  motivo?: string;
}

export interface VoceDaScrivere extends Voce {
  proposta: PropostaNuova;
}

export interface Anteprima {
  stagione: string;
  entrano: VoceDaScrivere[];
  presenti: Voce[];
  inCoda: Voce[];
  dubbi: Voce[];
  scartate: Voce[];
  /** Ruoli «Non trovato»: non entrano, si contano (n. 73). */
  ignorate: Voce[];
  /** Solo il numero: il contenuto non si legge. */
  celleScartate: number;
}

type Incarico = RigheTabelle['incarichi'];
type Ruolo = RigheTabelle['ruoli'];
type CategoriaSenzaProposta = 'presenti' | 'inCoda' | 'dubbi' | 'scartate' | 'ignorate';

// ---------------------------------------------------------------------------
// Confronto tra proposte
// ---------------------------------------------------------------------------

type Nomi = (id: string) => { nome: string; cognome: string } | undefined;

function nomeDi(p: PersonaProposta, nomi: Nomi): string {
  const persona = 'id' in p ? nomi(p.id) : p;
  return persona ? chiaveNome(persona) : '';
}

/** La stessa persona: per id se entrambe lo hanno, altrimenti per nome e cognome. */
function stessaPersona(a: PersonaProposta, b: PersonaProposta, nomi: Nomi): boolean {
  return 'id' in a && 'id' in b ? a.id === b.id : nomeDi(a, nomi) === nomeDi(b, nomi);
}

/** La stessa proposta, qualunque sia la fonte o l'attendibilità. */
function stessaProposta(a: ContenutoProposta, b: ContenutoProposta, nomi: Nomi): boolean {
  if (a.tipo === 'nuovo-incarico' && b.tipo === 'nuovo-incarico') {
    return a.dopo.clubId === b.dopo.clubId && a.dopo.ruoloId === b.dopo.ruoloId &&
      (a.dopo.qualifica ?? '') === (b.dopo.qualifica ?? '') && stessaPersona(a.dopo.persona, b.dopo.persona, nomi);
  }
  if (a.tipo === 'uscita' && b.tipo === 'uscita') return a.prima.incaricoId === b.prima.incaricoId && a.dopo.fine === b.dopo.fine;
  if (a.tipo === 'ruolo-vacante' && b.tipo === 'ruolo-vacante') {
    return a.dopo.clubId === b.dopo.clubId && a.dopo.ruoloId === b.dopo.ruoloId && a.dopo.stagione === b.dopo.stagione;
  }
  return false;
}

/** Il posto che una proposta riempie (un nome o un Vacante in un ruolo di un club). */
function posto(c: ContenutoProposta, incarico: (id: string) => Incarico | undefined): string | undefined {
  if (c.tipo === 'nuovo-incarico' || c.tipo === 'ruolo-vacante') return `${c.dopo.clubId}|${c.dopo.ruoloId}`;
  if (c.tipo === 'cambio-ruolo') {
    const i = incarico(c.prima.incaricoId);
    return i && `${i.club_id}|${c.dopo.ruoloId}`;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Una riga
// ---------------------------------------------------------------------------

interface Candidata {
  riga: number;
  testo: string;
  motivo: string[];
  contenuto: ContenutoProposta;
  fonte: FonteProposta;
  attendibilita: PropostaNuova['attendibilita'];
  ruolo: Ruolo;
  verificatoIl: string;
  nota: string[];
}

type Esito = { candidata: Candidata } | { categoria: CategoriaSenzaProposta; voce: Voce };

/** Le colonne che dicono chi e dove: con un recapito dentro, la riga si scarta. */
const DI_IDENTITA: Colonna[] = [
  'stagione', 'competizione', 'girone', 'club', 'ruolo', 'stato', 'nome', 'cognome', 'attendibilita', 'tipo_fonte',
  'qualifica', 'nazionalita',
];
const ETICHETTA_COLONNA: Partial<Record<Colonna, string>> = {
  stagione: 'Stagione', competizione: 'Competizione', club: 'Club', ruolo: 'Ruolo', nome: 'Nome', cognome: 'Cognome',
  attendibilita: 'Attendibilità', tipo_fonte: 'Tipo fonte', fonte_url: 'Fonte (link)', data_verifica: 'Data verifica',
};

const ATTENDIBILITA = new Map<string, PropostaNuova['attendibilita']>([
  ['alta', 'alta'], ['media', 'media'], ['fonti discordanti', 'fonti-discordanti'], ['da verificare', 'da-verificare'],
]);
const TIPI_FONTE = new Map<string, FonteProposta['tipo']>([
  ['sito ufficiale', 'sito-ufficiale'], ['comunicato', 'comunicato'], ['articolo', 'articolo'],
  ['conferma interna', 'conferma-interna'],
]);
export const NOME_CONFERMA_INTERNA = 'Conferma interna del team';

const giorno = (iso: string) => iso.split('-').reverse().join('/');

/** `https://…` con un dominio; senza nome utente o password. */
function indirizzo(testo: string): URL | undefined {
  try {
    const url = new URL(testo);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !url.username && !url.password ? url : undefined;
  } catch {
    return undefined;
  }
}

/** Solo il profilo di una persona, senza ciò che si accoda copiando il link (`?utm…`). */
function profiloLinkedIn(testo: string): string | undefined {
  const url = indirizzo(testo);
  return url && /(^|\.)linkedin\.com$/i.test(url.hostname) && /^\/in\/[^/]+/.test(url.pathname)
    ? `${url.origin}${url.pathname}`
    : undefined;
}

function preparaContesto(t: Tabelle) {
  const stagione = stagioneCorrente(t.partecipazioni);
  const persone = new Map(t.persone.map((p) => [p.id, p]));
  const incarichi = new Map(t.incarichi.map((i) => [i.id, i]));
  const ruoli = new Map(t.ruoli.map((r) => [r.id, r]));
  const competizioni = new Map(t.competizioni.map((c) => [c.id, c]));
  return {
    t,
    stagione,
    club: riconoscitoreClub(t, stagione),
    omonimi: indicePersone(t),
    persona: (id: string) => persone.get(id),
    incarico: (id: string) => incarichi.get(id),
    ruolo: (id: string) => ruoli.get(id),
    nomeRuolo(ruolo: Ruolo, clubId: string) {
      const p = t.partecipazioni.find((x) => x.club_id === clubId && x.stagione === stagione);
      const c = p && competizioni.get(p.competizione_id);
      return nomeRuolo(ruolo, c && { squadraGiovanilePrincipale: c.squadra_giovanile_principale });
    },
  };
}
type Contesto = ReturnType<typeof preparaContesto>;

function esaminaRiga(riga: RigaFile, x: Contesto, scartaCella: () => void): Esito {
  const celle = { ...riga.celle };
  const leggi = (c: Colonna) => {
    const v = celle[c];
    return v instanceof Date ? v.toISOString().slice(0, 10) : (v ?? '').replace(/\s+/g, ' ');
  };
  const fuori = (categoria: CategoriaSenzaProposta, testo: string, motivo?: string): Esito =>
    ({ categoria, voce: { riga: riga.numero, testo, ...(motivo ? { motivo } : {}) } });

  // Nessun recapito: nemmeno nell'anteprima, quindi questo controllo viene prima di tutto.
  const conRecapito = DI_IDENTITA.filter((c) => !(celle[c] instanceof Date) && haRecapito(leggi(c)));
  if (conRecapito.length > 0) {
    conRecapito.forEach(scartaCella);
    return fuori('scartate', `Riga ${riga.numero}`, 'C’è un’email o un numero di telefono dove non può stare.');
  }
  for (const c of ['note', 'incarico_originale'] as const) {
    if (haRecapito(leggi(c))) { delete celle[c]; scartaCella(); }
  }
  if (leggi('linkedin')) {
    const profilo = profiloLinkedIn(leggi('linkedin'));
    if (profilo) celle.linkedin = profilo;
    else { delete celle.linkedin; scartaCella(); }
  }

  const nome = leggi('nome');
  const cognome = leggi('cognome');
  const chi = `${nome} ${cognome}`.trim();
  const statoScritto = chiave(leggi('stato'));
  const stato = statoScritto || (chi ? 'nome' : '');
  const testo = [stato === 'vacante' ? 'Vacante' : chi, leggi('ruolo'), leggi('club')].filter(Boolean).join(' · ') ||
    `Riga ${riga.numero}`;

  if (stato === 'non trovato') return fuori('ignorate', testo);
  if (stato !== 'nome' && stato !== 'vacante') {
    return fuori('scartate', testo, 'Lo stato deve essere Nome, Vacante o Non trovato.');
  }

  // Campi obbligatori (specifica §1).
  const tipoFonte = TIPI_FONTE.get(chiave(leggi('tipo_fonte')));
  const obbligatori: Colonna[] = [
    'stagione', 'competizione', 'club', 'ruolo',
    ...(stato === 'nome' ? ['nome', 'cognome', 'attendibilita'] as const : []),
    'tipo_fonte', ...(tipoFonte === 'conferma-interna' ? [] : ['fonte_url'] as const), 'data_verifica',
  ];
  const mancanti = obbligatori.filter((c) => !leggi(c));
  if (mancanti.length > 0) {
    return fuori('scartate', testo, `Manca: ${mancanti.map((c) => ETICHETTA_COLONNA[c]).join(', ')}.`);
  }

  // Stagione, fonte, attendibilità.
  const stagione = leggi('stagione');
  if (!stagioneValida(stagione)) return fuori('dubbi', testo, 'La stagione va scritta come 2026-27.');
  if (stagione !== x.stagione) {
    return fuori('dubbi', testo, `La riga è della stagione ${stagione}, l’app è sulla ${x.stagione}: non si importa.`);
  }
  if (!tipoFonte) {
    return fuori('dubbi', testo, 'Il tipo di fonte deve essere Sito ufficiale, Comunicato, Articolo o Conferma interna.');
  }
  const collegamento = leggi('fonte_url');
  const url = collegamento ? indirizzo(collegamento) : undefined;
  if (url && indirizzoDiContatto(url)) {
    scartaCella();
    return fuori('scartate', testo, 'La fonte è un indirizzo per scrivere a qualcuno, non una pagina.');
  }
  if (collegamento && !url) return fuori('dubbi', testo, 'La fonte non è un indirizzo web completo (https://…).');
  const fonte: FonteProposta = tipoFonte === 'conferma-interna'
    ? { tipo: tipoFonte, nome: NOME_CONFERMA_INTERNA, ...(url ? { url: collegamento } : {}) }
    : { tipo: tipoFonte, nome: url!.hostname.replace(/^www\./, ''), url: collegamento };
  // Un Vacante senza attendibilità la riceve in coda, dall'Admin: non si inventa.
  const attendibilita = leggi('attendibilita') ? ATTENDIBILITA.get(chiave(leggi('attendibilita'))) : 'da-verificare';
  if (!attendibilita) {
    return fuori('dubbi', testo, 'L’attendibilità deve essere Alta, Media, Fonti discordanti o Da verificare.');
  }

  // Club e ruolo.
  const club = x.club(leggi('club'), leggi('competizione'), leggi('girone'));
  if ('motivo' in club) return fuori('dubbi', testo, club.motivo);
  const riconosciuto = riconosciRuolo(leggi('ruolo'));
  if (!riconosciuto) {
    const originale = leggi('incarico_originale');
    return fuori('dubbi', testo, chiave(leggi('ruolo')).startsWith('altro') && originale
      ? `«${originale}» non corrisponde a nessun ruolo dell’app.`
      : `Il ruolo «${leggi('ruolo')}» non corrisponde a nessun ruolo dell’app.`);
  }
  const ruolo = x.ruolo(riconosciuto.ruoloId);
  if (!ruolo) return fuori('dubbi', testo, `Il ruolo «${leggi('ruolo')}» non c’è ancora nell’app.`);
  const ruoloAVideo = x.nomeRuolo(ruolo, club.id);
  const qui = `${ruoloAVideo} · ${club.nome}`;
  const descrizione = stato === 'vacante' ? `Vacante · ${qui}` : `${chi} · ${qui}`;
  if (stato === 'vacante' && chi) return fuori('dubbi', descrizione, 'È segnato Vacante ma ha un nome.');
  if (stato === 'nome' && /[/;,&+]/.test(chi)) {
    return fuori('dubbi', descrizione, 'Più nomi nella stessa cella: serve una riga per persona.');
  }

  // Date: se non è valida non si indovina.
  const date: Partial<Record<'data_verifica' | 'dal' | 'al', string>> = {};
  for (const [colonna, etichetta] of [['data_verifica', 'Data verifica'], ['dal', 'Dal'], ['al', 'Al']] as const) {
    const scritta = celle[colonna];
    if (scritta === undefined) continue;
    const iso = leggiData(scritta);
    if (!iso) return fuori('dubbi', descrizione, `La data «${etichetta}» non è valida (serve AAAA-MM-GG o GG/MM/AAAA).`);
    date[colonna] = iso;
  }
  const { dal, al } = date;
  if (dal && al && al < dal) return fuori('dubbi', descrizione, '«Al» viene prima di «Dal».');

  // Squadra seguita: solo per i ruoli che la prevedono.
  let qualifica: string | undefined;
  const nota = [`Verificato il ${giorno(date.data_verifica!)}`];
  if (leggi('incarico_originale')) nota.push(`Nel file: ${leggi('incarico_originale')}`);
  if (leggi('linkedin')) nota.push(`LinkedIn: ${leggi('linkedin')}`);
  if (ruolo.con_qualifica) {
    const scritta = leggi('qualifica') ? leggiQualifica(leggi('qualifica')) : riconosciuto.qualifica;
    if (scritta === null) return fuori('dubbi', descrizione, `La squadra seguita «${leggi('qualifica')}» non è tra quelle ammesse.`);
    qualifica = scritta;
  } else if (leggi('qualifica')) nota.push(`Squadra indicata: ${leggi('qualifica')}`);

  const incarichi = x.t.incarichi.filter((i) => i.club_id === club.id && i.ruolo_id === ruolo.id);
  const titolari = incarichi.filter((i) => !i.fine && (i.alla === null || i.alla >= stagione));
  const vacante = x.t.ruoli_vacanti.find((v) => v.club_id === club.id && v.ruolo_id === ruolo.id && v.stagione === stagione);
  const nomeTitolare = (i: Incarico) => {
    const p = x.persona(i.persona_id);
    return p ? `${p.nome} ${p.cognome}` : 'un’altra persona';
  };
  const candidata = (voce: string, contenuto: ContenutoProposta, motivo: string[] = []): Esito => ({
    candidata: {
      riga: riga.numero, testo: voce, motivo, contenuto, fonte, attendibilita, ruolo,
      verificatoIl: date.data_verifica!, nota,
    },
  });

  if (stato === 'vacante') {
    if (vacante) return fuori('presenti', descrizione, 'È già segnato Vacante.');
    if (titolari.length > 1) {
      return fuori('dubbi', descrizione, `In app ci sono ${titolari.length} persone in questo ruolo: servono prima le uscite.`);
    }
    const [lascia] = titolari;
    if (dal && stagioneDellaData(dal) !== stagione) {
      return fuori('dubbi', descrizione, `La data «Dal» non cade nella stagione ${stagione}.`);
    }
    if (lascia?.inizio && dal && dal < lascia.inizio) {
      return fuori('dubbi', descrizione, `«Dal» viene prima dell’inizio di ${nomeTitolare(lascia)}.`);
    }
    return candidata(descrizione, {
      tipo: 'ruolo-vacante',
      prima: lascia ? { incaricoId: lascia.id } : {},
      dopo: {
        clubId: club.id, ruoloId: ruolo.id, stagione, ...(dal ? { dal } : {}), ...(leggi('note') ? { nota: leggi('note') } : {}),
      },
    }, lascia ? [`Oggi c’è ${nomeTitolare(lascia)}: approvando, lascia il ruolo.`] : []);
  }

  if (leggi('note')) nota.push(leggi('note'));
  const omonimi = x.omonimi({ nome, cognome });
  const suoi = titolari.filter((i) => omonimi.includes(i.persona_id));

  if (al) {
    const uscita = `Uscita di ${chi} · ${qui}`;
    if (suoi.length > 1) return fuori('dubbi', uscita, 'Più persone con questo nome hanno questo ruolo: non so quale lasci.');
    const [suo] = suoi;
    if (!suo) {
      if (incarichi.some((i) => omonimi.includes(i.persona_id) && i.fine === al)) {
        return fuori('presenti', uscita, 'L’uscita è già registrata.');
      }
      return fuori('dubbi', uscita, 'L’incarico risulta finito ma in app non è aperto: lo Storico non si può ancora importare.');
    }
    const alla = stagioneDellaData(al)!;
    if ((suo.inizio && al < suo.inizio) || alla < suo.dalla || (suo.alla !== null && suo.alla < alla)) {
      return fuori('dubbi', uscita, 'La data «Al» non va d’accordo con l’incarico che c’è in app.');
    }
    return candidata(uscita, { tipo: 'uscita', prima: { incaricoId: suo.id }, dopo: { fine: al } });
  }

  if (suoi.length > 0) {
    const [suo] = suoi;
    return fuori('presenti', descrizione, qualifica && suo.qualifica !== qualifica
      ? `È già in carica (in app ${suo.qualifica ?? 'senza squadra'}, nel file ${qualifica}): l’import non cambia i dati.`
      : 'È già in carica.');
  }
  if (omonimi.length > 1) {
    return fuori('dubbi', descrizione, `In app ci sono ${omonimi.length} persone con questo nome: non so quale sia.`);
  }
  if (dal && stagioneDellaData(dal)! > stagione) {
    return fuori('dubbi', descrizione, `La data «Dal» viene dopo la stagione ${stagione}.`);
  }
  const dalla = dal ? stagioneDellaData(dal)! : stagione;
  // Come la funzione di approvazione: un ruolo singolo con un titolare non si riempie.
  const occupante = !ruolo.multiplo && incarichi.find((i) => !i.fine && (i.alla === null || i.alla >= dalla));
  if (occupante) {
    return fuori('dubbi', descrizione, `Il ruolo è occupato da ${nomeTitolare(occupante)}: serve prima un’uscita.`);
  }

  const motivo: string[] = [];
  let persona: PersonaProposta;
  if (omonimi.length === 1) {
    persona = { id: omonimi[0] };
    motivo.push('Persona già in app.');
  } else {
    const paese = leggi('nazionalita') ? leggiNazionalita(leggi('nazionalita')) : undefined;
    if (leggi('nazionalita') && !paese) motivo.push('Il codice della nazionalità non esiste: entra senza.');
    persona = { nome, cognome, ...(paese ? { nazionalita: paese } : {}) };
    motivo.push('Persona nuova.');
  }
  if (vacante) motivo.push('Oggi il ruolo è Vacante: approvando, il nome lo sostituisce.');
  return candidata(descrizione, {
    tipo: 'nuovo-incarico',
    prima: null,
    dopo: { persona, clubId: club.id, ruoloId: ruolo.id, dalla, ...(dal ? { inizio: dal } : {}), ...(qualifica ? { qualifica } : {}) },
  }, motivo);
}

// ---------------------------------------------------------------------------
// Tutto il file
// ---------------------------------------------------------------------------

export function preparaAnteprima(file: FileLetto, tabelle: Tabelle, proposte: Proposta[]): Anteprima {
  const x = preparaContesto(tabelle);
  const stagioni = new Set(file.righe.map((r) => String(r.celle.stagione ?? '')).filter(stagioneValida));
  if (stagioni.size > 1) {
    throw new ErroreFile(`Nel file ci sono più stagioni (${[...stagioni].sort().join(', ')}): ne serve una sola per file.`);
  }
  const a: Anteprima = {
    stagione: [...stagioni][0] ?? x.stagione,
    entrano: [], presenti: [], inCoda: [], dubbi: [], scartate: [], ignorate: [],
    celleScartate: file.celleScartate,
  };
  const fuori = (categoria: CategoriaSenzaProposta, c: Candidata, motivo: string) =>
    a[categoria].push({ riga: c.riga, testo: c.testo, motivo });

  let candidate: Candidata[] = [];
  for (const riga of file.righe) {
    const esito = esaminaRiga(riga, x, () => { a.celleScartate++; });
    if ('candidata' in esito) candidate.push(esito.candidata);
    else a[esito.categoria].push(esito.voce);
  }

  // 1. Due righe uguali nel file: vale la verifica più recente, l'altra fonte resta scritta nella nota.
  const scelte: Candidata[] = [];
  for (const c of [...candidate].sort((p, q) => q.verificatoIl.localeCompare(p.verificatoIl) || p.riga - q.riga)) {
    const gemella = scelte.find((s) => stessaProposta(s.contenuto, c.contenuto, x.persona));
    if (!gemella) { scelte.push(c); continue; }
    if (c.fonte.url && c.fonte.url !== gemella.fonte.url) gemella.nota.push(`Altra fonte: ${c.fonte.url}`);
    fuori('scartate', c, `Doppione della riga ${gemella.riga}.`);
  }
  candidate = scelte.sort((p, q) => p.riga - q.riga);

  // 2. Ciò che è già in coda non si riscrive.
  const inAttesa = proposte.flatMap((p) => (p.stato === 'in-attesa' && p.contenuto ? [p.contenuto] : []));
  candidate = candidate.filter((c) => {
    if (!inAttesa.some((p) => stessaProposta(p, c.contenuto, x.persona))) return true;
    fuori('inCoda', c, 'È già in coda.');
    return false;
  });

  // 3. Lo stesso posto conteso: due righe del file, oppure una riga e una proposta in attesa.
  const posti = candidate.map((c) => posto(c.contenuto, x.incarico));
  candidate = candidate.filter((c, i) => {
    const suo = posti[i];
    if (!suo) {
      const altraData = c.contenuto.tipo === 'uscita' && inAttesa.some((p) =>
        p.tipo === 'uscita' && c.contenuto.tipo === 'uscita' && p.prima.incaricoId === c.contenuto.prima.incaricoId);
      if (altraData) fuori('dubbi', c, 'In coda c’è già la sua uscita, con un’altra data: decidila prima.');
      return !altraData;
    }
    // In un ruolo multiplo i nomi convivono; un Vacante no.
    const contende = (altro: ContenutoProposta) =>
      !c.ruolo.multiplo || altro.tipo === 'ruolo-vacante' || c.contenuto.tipo === 'ruolo-vacante';
    const altre = candidate.filter((d, j) => j !== i && posti[j] === suo && contende(d.contenuto));
    if (altre.length > 0) {
      fuori('dubbi', c, `Nel file c’è un’altra riga per lo stesso ruolo (riga ${altre.map((d) => d.riga).join(', ')}).`);
      return false;
    }
    if (inAttesa.some((p) => posto(p, x.incarico) === suo && contende(p))) {
      fuori('dubbi', c, 'In coda c’è già un’altra proposta per questo ruolo: decidila prima.');
      return false;
    }
    return true;
  });

  // 4. Una persona nuova una volta sola: all'approvazione ogni proposta ne creerebbe un'altra.
  const nuove = new Map<string, number | undefined>();
  for (const p of inAttesa) {
    if (p.tipo === 'nuovo-incarico' && !('id' in p.dopo.persona)) nuove.set(chiaveNome(p.dopo.persona), undefined);
  }
  candidate = candidate.filter((c) => {
    if (c.contenuto.tipo !== 'nuovo-incarico' || 'id' in c.contenuto.dopo.persona) return true;
    const k = chiaveNome(c.contenuto.dopo.persona);
    if (!nuove.has(k)) { nuove.set(k, c.riga); return true; }
    const riga = nuove.get(k);
    fuori('dubbi', c, `Persona nuova con lo stesso nome ${riga ? `della riga ${riga}` : 'di una proposta in coda'}: ` +
      'approva prima quella, poi reimporta il file, altrimenti in app ci sarebbero due persone.');
    return false;
  });

  // 5. Se per lo stesso incarico c'è anche un'uscita (nel file o in coda), lo chiude l'uscita, con la sua data.
  const uscite = [
    ...candidate.map((u) => ({ contenuto: u.contenuto, dove: `riga ${u.riga}` })),
    ...inAttesa.map((contenuto) => ({ contenuto, dove: 'in coda' })),
  ];
  for (const c of candidate) {
    if (c.contenuto.tipo !== 'ruolo-vacante' || !c.contenuto.prima.incaricoId) continue;
    const { incaricoId } = c.contenuto.prima;
    const uscita = uscite.find((u) => u.contenuto.tipo === 'uscita' && u.contenuto.prima.incaricoId === incaricoId);
    if (!uscita || uscita.contenuto.tipo !== 'uscita' || uscita.contenuto.dopo.fine === c.contenuto.dopo.dal) continue;
    c.contenuto = { ...c.contenuto, prima: {} };
    c.motivo = [`Approva prima l’uscita (${uscita.dove}).`];
  }

  a.entrano = candidate.map((c) => ({
    riga: c.riga,
    testo: c.testo,
    ...(c.motivo.length > 0 || c.attendibilita === 'da-verificare'
      ? { motivo: [...c.motivo, ...(c.attendibilita === 'da-verificare' ? ['Attendibilità da scegliere in coda.'] : [])].join(' ') }
      : {}),
    proposta: { contenuto: c.contenuto, fonte: c.fonte, attendibilita: c.attendibilita, nota: c.nota.join(' · ') },
  }));
  for (const elenco of [a.presenti, a.inCoda, a.dubbi, a.scartate, a.ignorate]) elenco.sort((p, q) => p.riga - q.riga);
  return a;
}
