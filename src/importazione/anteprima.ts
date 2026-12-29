// Che cosa succederebbe importando: ogni riga del file finisce in una categoria, e quelle che entrano diventano
// Proposte di cambio. Qui non si scrive niente. Regole: gestione/import/TEMPLATE-IMPORT.md (repository privato).
import type {
  CampiIncarico, ContenutoProposta, FonteProposta, PersonaProposta, Proposta, PropostaNuova,
} from '../coda/tipi';
import { dataRiferimentoDi } from '../data/supabase/dataRiferimento';
import { stagioneCorrente } from '../data/supabase/mappe';
import type { RigheTabelle, Tabelle } from '../data/supabase/righe';
import { stagioneValida } from '../domain/stagioni';
import { ErroreFile, type Colonna, type FileLetto, type RigaFile } from './lettura';
import {
  chiaveNome, indicePersone, leggiArea, leggiData, leggiNazionalita, leggiQualifica, riconosciRuolo, riconoscitoreClub,
} from './riconoscimento';
import {
  contenutiInAttesa, contesoInCoda, GIA_IN_CODA, haGiaUnUscita, inCarica, indirizzo, nomeInCarica, nomeRuoloNelClub,
  nomiNuoviInCoda, occupante, piuNomi, PIU_NOMI, posto, POSTO_CONTESO_IN_CODA, preparaFonte, problemaDataVacante,
  RESPONSABILE_NON_TROVATO, siContendono, stagioneDiInizio, stessaProposta, USCITA_CON_ALTRA_DATA, uscitaCheChiude,
  vaDAccordoConIncarico,
} from './regole';
import { chiave, haRecapito } from './testo';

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

const giorno = (iso: string) => iso.split('-').reverse().join('/');

/** Solo il profilo di una persona, senza ciò che si accoda copiando il link (`?utm…`). */
function profiloLinkedIn(testo: string): string | undefined {
  const url = indirizzo(testo);
  return url && /(^|\.)linkedin\.com$/i.test(url.hostname) && /^\/in\/[^/]+/.test(url.pathname)
    ? `${url.origin}${url.pathname}`
    : undefined;
}

function preparaContesto(t: Tabelle, oggi: string) {
  const stagione = stagioneCorrente(t.partecipazioni);
  const persone = new Map(t.persone.map((p) => [p.id, p]));
  const incarichi = new Map(t.incarichi.map((i) => [i.id, i]));
  const ruoli = new Map(t.ruoli.map((r) => [r.id, r]));
  return {
    t,
    oggi,
    stagione,
    club: riconoscitoreClub(t, stagione),
    omonimi: indicePersone(t),
    persona: (id: string) => persone.get(id),
    incarico: (id: string) => incarichi.get(id),
    ruolo: (id: string) => ruoli.get(id),
    nomeRuolo: (ruolo: Ruolo, clubId: string) => nomeRuoloNelClub(t, stagione, ruolo, clubId),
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
  for (const c of ['note', 'incarico_originale', 'area_geografica', 'responsabile_diretto'] as const) {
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
  const esitoFonte = preparaFonte(tipoFonte, leggi('fonte_url'));
  if ('problema' in esitoFonte) {
    if (esitoFonte.recapito) scartaCella();
    return fuori(esitoFonte.recapito ? 'scartate' : 'dubbi', testo, esitoFonte.problema);
  }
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
  if (stato === 'nome' && piuNomi(chi)) return fuori('dubbi', descrizione, PIU_NOMI);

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
  if (date.data_verifica! > x.oggi) return fuori('dubbi', descrizione, 'La data di verifica è nel futuro.');
  const fonte: FonteProposta = { ...esitoFonte.fonte, verificatoIl: date.data_verifica };

  // Squadra seguita: solo per i ruoli che la prevedono.
  let qualifica: string | undefined;
  const nota = [`Verificato il ${giorno(date.data_verifica!)}`];
  const dicitura = leggi('incarico_originale');
  const area = leggiArea(leggi('area_geografica'));
  const responsabile = leggi('responsabile_diretto');
  const campi: CampiIncarico = {
    ...(dicitura ? { dicitura } : {}), ...(area.length > 0 ? { area } : {}), ...(responsabile ? { responsabile } : {}),
  };
  if (leggi('linkedin')) nota.push(`LinkedIn: ${leggi('linkedin')}`);
  if (ruolo.con_qualifica) {
    const scritta = leggi('qualifica') ? leggiQualifica(leggi('qualifica')) : riconosciuto.qualifica;
    if (scritta === null) return fuori('dubbi', descrizione, `La squadra seguita «${leggi('qualifica')}» non è tra quelle ammesse.`);
    qualifica = scritta;
  } else if (leggi('qualifica')) nota.push(`Squadra indicata: ${leggi('qualifica')}`);

  const incarichi = x.t.incarichi.filter((i) => i.club_id === club.id && i.ruolo_id === ruolo.id);
  const titolari = inCarica(incarichi, stagione);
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

  // Uscite e Vacanti non hanno dove tenere la qualifica ufficiale: resta scritta nella nota.
  if (dicitura && (stato === 'vacante' || al)) nota.push(`Nel file: ${dicitura}`);

  if (stato === 'vacante') {
    if (vacante) return fuori('presenti', descrizione, 'È già segnato Vacante.');
    if (titolari.length > 1) {
      return fuori('dubbi', descrizione, `In app ci sono ${titolari.length} persone in questo ruolo: servono prima le uscite.`);
    }
    const [lascia] = titolari;
    const problema = problemaDataVacante(dal, stagione, lascia, lascia ? nomeTitolare(lascia) : '');
    if (problema) return fuori('dubbi', descrizione, problema);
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
    if (!vaDAccordoConIncarico(suo, al)) {
      return fuori('dubbi', uscita, 'La data «Al» non va d’accordo con l’incarico che c’è in app.');
    }
    return candidata(uscita, { tipo: 'uscita', prima: { incaricoId: suo.id }, dopo: { fine: al } });
  }

  if (suoi.length > 0) {
    const [suo] = suoi;
    const diversi = (dicitura && suo.dicitura !== dicitura) ||
      (area.length > 0 && suo.area_competenza?.join() !== area.join()) || (responsabile && suo.responsabile !== responsabile);
    return fuori('presenti', descrizione, qualifica && suo.qualifica !== qualifica
      ? `È già in carica (in app ${suo.qualifica ?? 'senza squadra'}, nel file ${qualifica}): l’import non cambia i dati.`
      : diversi
        ? 'È già in carica: l’import non cambia i dati (qualifica ufficiale, area e responsabile restano quelli in app).'
        : 'È già in carica.');
  }
  if (omonimi.length > 1) {
    return fuori('dubbi', descrizione, `In app ci sono ${omonimi.length} persone con questo nome: non so quale sia.`);
  }
  const inizio = stagioneDiInizio(dal, stagione);
  if ('problema' in inizio) return fuori('dubbi', descrizione, inizio.problema);
  const { dalla } = inizio;
  const chiOccupa = occupante(incarichi, ruolo, dalla);
  if (chiOccupa) return fuori('dubbi', descrizione, `Il ruolo è occupato da ${nomeTitolare(chiOccupa)}: serve prima un’uscita.`);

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
    dopo: {
      persona, clubId: club.id, ruoloId: ruolo.id, dalla, ...(dal ? { inizio: dal } : {}), ...(qualifica ? { qualifica } : {}),
      ...campi,
    },
  }, motivo);
}

// ---------------------------------------------------------------------------
// Tutto il file
// ---------------------------------------------------------------------------

/** Le persone nominate nel file, club per club («club|nome cognome»): servono a riconoscere i responsabili. */
function nominatiNelFile(file: FileLetto, x: Contesto): Set<string> {
  const nominati = new Set<string>();
  for (const { celle } of file.righe) {
    const leggi = (c: Colonna) => String(celle[c] ?? '');
    const club = x.club(leggi('club'), leggi('competizione'), leggi('girone'));
    if ('id' in club) nominati.add(`${club.id}|${chiave(`${leggi('nome')} ${leggi('cognome')}`)}`);
  }
  return nominati;
}

/** Il responsabile scritto non si trova: si avvisa, senza fermare niente (in app resterà solo il nome). */
function avvisaResponsabili(candidate: Candidata[], file: FileLetto, x: Contesto) {
  const nelFile = nominatiNelFile(file, x);
  for (const { contenuto, motivo } of candidate) {
    if (contenuto.tipo !== 'nuovo-incarico' || !contenuto.dopo.responsabile) continue;
    const { clubId, responsabile } = contenuto.dopo;
    if (nelFile.has(`${clubId}|${chiave(responsabile)}`) || nomeInCarica(x.t, x.stagione, clubId, responsabile)) continue;
    motivo.push(RESPONSABILE_NON_TROVATO(responsabile));
  }
}

export function preparaAnteprima(
  file: FileLetto, tabelle: Tabelle, proposte: Proposta[],
  oggi = dataRiferimentoDi({ data_riferimento: null }, new Date()),
): Anteprima {
  const x = preparaContesto(tabelle, oggi);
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
  const inAttesa = contenutiInAttesa(proposte);
  candidate = candidate.filter((c) => {
    if (!inAttesa.some((p) => stessaProposta(p, c.contenuto, x.persona))) return true;
    fuori('inCoda', c, GIA_IN_CODA);
    return false;
  });

  // 3. Lo stesso posto conteso: due righe del file, oppure una riga e una proposta in attesa.
  const posti = candidate.map((c) => posto(c.contenuto, x.incarico));
  candidate = candidate.filter((c, i) => {
    const suo = posti[i];
    if (!suo) {
      const altraData = haGiaUnUscita(c.contenuto, inAttesa);
      if (altraData) fuori('dubbi', c, USCITA_CON_ALTRA_DATA);
      return !altraData;
    }
    const altre = candidate.filter((d, j) => j !== i && posti[j] === suo && siContendono(c.contenuto, d.contenuto, c.ruolo));
    if (altre.length > 0) {
      fuori('dubbi', c, `Nel file c’è un’altra riga per lo stesso ruolo (riga ${altre.map((d) => d.riga).join(', ')}).`);
      return false;
    }
    if (contesoInCoda(c.contenuto, c.ruolo, inAttesa, x.incarico)) {
      fuori('dubbi', c, POSTO_CONTESO_IN_CODA);
      return false;
    }
    return true;
  });

  // 4. Una persona nuova una volta sola: all'approvazione ogni proposta ne creerebbe un'altra.
  const nuove = new Map<string, number | undefined>();
  for (const k of nomiNuoviInCoda(inAttesa)) nuove.set(k, undefined);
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
    const chiude = uscitaCheChiude(c.contenuto, uscite.map((u) => u.contenuto));
    if (!chiude || c.contenuto.tipo !== 'ruolo-vacante') continue;
    c.contenuto = { ...c.contenuto, prima: {} };
    c.motivo = [`Approva prima l’uscita (${uscite.find((u) => u.contenuto === chiude)!.dove}).`];
  }

  avvisaResponsabili(candidate, file, x);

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
