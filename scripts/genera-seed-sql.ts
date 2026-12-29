/**
 * Genera la semina SQL dei dati finti (supabase/seed/) dai JSON della demo e dalle classifiche.
 *
 *   npm run genera-seed
 *
 * L'SQL non si applica da qui: lo applica la chat di gestione col connettore, un file alla volta, in ordine.
 * Stesso ingresso, stessi file: le date di verifica si contano dalla data di riferimento dei dati
 * (`generati.json`), non da oggi.
 *
 * Scrive anche CONTROLLO.sql (un md5 per tabella, da confrontare dopo il caricamento) e CONTEGGI.md
 * con i valori attesi.
 *
 * La semina di v0.3a (questa cartella) è già applicata e non cambia: si genera dai soli dati di allora.
 * I club reali di v0.3b vanno in `seed/v03b/`, con soli inserimenti che non toccano righe esistenti, più
 * un file a parte, e dichiarato, che attiva i gironi già presenti come non inclusi.
 * I club dei campionati esteri vanno in `seed/v03b/estero/`, con soli inserimenti.
 *
 * Gli md5 non si calcolano qui: si misurano su un Postgres 17 vero con la semina
 * applicata e si copiano in IMPRONTE. Se i dati cambiano vanno rimisurati, e il test lo segnala.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FileClassifica, FileClub, FileGenerati, FileStruttura } from '../src/data/formatoFile.ts';

export const ORGANIZZAZIONE = { id: 'org-demo', nome: 'Organizzazione demo' };

/** Dimensione massima di un file di semina, in byte. */
export const MAX_BYTE = 40_000;

export interface IngressoSeme {
  struttura: FileStruttura;
  club: FileClub;
  classifiche: FileClassifica[];
  generati: FileGenerati;
}

/** I ruoli di v0.3a con il loro `ordine` di allora: quelli che la semina di v0.3a scrive. */
const ORDINE_V03A: Record<string, number> = {
  presidente: 1, 'co-presidente': 2, patron: 3, 'direttore-generale': 4, 'amministratore-delegato': 5,
  'direttore-operativo': 6, 'direttore-sportivo': 7, 'scouting-prima-squadra': 8, allenatore: 9,
  'responsabile-settore-giovanile': 1, 'coordinatore-settore-giovanile': 2, 'capo-scouting': 3,
  'scouting-settore-giovanile': 4, 'allenatore-giovanile': 5, 'allenatore-altra-squadra-giovanile': 6,
};

/** Ciò che v0.3b aggiunge rispetto ai dati della semina di v0.3a. */
export const V03B = {
  competizioni: ['serie-b', 'serie-c'],
  /** I ruoli di `struttura.json` che non sono in questo elenco sono nuovi (vanno in `91-ruoli.sql`). */
  ordineRuoliDiPrima: ORDINE_V03A,
  /** Già nel database come non inclusi e senza zone. */
  gironiAttivati: { 'serie-d': ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] } as Record<string, string[]>,
  /** Classifiche della semina di v0.3a: ogni altro file di `classifiche/` è un'aggiunta. */
  classificheBase: ['serie-a.json', 'serie-d-a.json', 'super-league.json'],
};

/** I paesi e le competizioni dei campionati esteri: nel database entrano con `seed/v03b/estero/`. */
export const ESTERO = {
  paesi: ['de', 'en', 'es', 'fr', 'nl', 'be', 'pt', 'at', 'mc'],
  competizioni: [
    'bundesliga-germania', 'premier-league', 'laliga', 'ligue-1', 'eredivisie', 'pro-league', 'primeira-liga',
    'bundesliga-austria',
  ],
};

export interface FileSeme {
  nome: string;
  sql: string;
}

export interface Seme {
  file: FileSeme[];
  /** Righe attese per tabella, nell'ordine di inserimento. */
  conteggi: [tabella: string, righe: number][];
}

/** md5 di ogni tabella dopo la semina, misurati con CONTROLLO.sql su PostgreSQL 17. */
export const IMPRONTE: { semina: string; tabelle: Record<string, string> } = {
  semina: '847cb2a95358a6dcc3ba409d2157274d',
  tabelle: {
    organizzazioni: 'a0dc6d12b1815f4a395c6e36ddffe832',
    paesi: '2090954041a2a2959bdc9c28dbd853c8',
    competizioni: '9327317109d88dcd61ceaafa0157fd0f',
    gironi: 'ca2f82ae0f33f5aa4745f2b8e25b0308',
    ruoli: '8e857dc910e7b2eb34bbc16de2b5724f',
    club: '834b9a7a07b351b3cbaf23e472874f36',
    partecipazioni: 'ab177a29ce3c8dedd9cf6e585915f0bb',
    classifiche: '6a8a0363d2dd55f738a08ce76738ab2f',
    righe_classifica: 'b097ab973b08e950afb304f291236494',
    persone: 'e0bf5617fe40c95c957995e662316e04',
    fonti: '0fbe98adf8935a22bfbb1fc5d04839b7',
    incarichi: 'fda7cb29e731dc57aee65a71f84da319',
    ruoli_vacanti: 'c1f56550588759af5f03a43482e851b0',
    periodi_calciatore: '287fba9d7f7b19425043a016d1905aec',
  },
};

/** Riconosce la semina su cui sono state misurate le impronte. */
export const improntaSemina = ({ file }: Seme) =>
  createHash('md5').update(file.map((f) => f.sql).join('')).digest('hex');

/** Valore semplice come letterale SQL (con gli apostrofi raddoppiati). */
export function letterale(v: string | number | boolean | undefined): string {
  if (v === undefined) return 'null';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`Numero non valido: ${v}`);
    return String(v);
  }
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return `'${v.replaceAll("'", "''")}'`;
}

const testi = (v: string[] | undefined) => (v ? `array[${v.map(letterale).join(', ')}]::text[]` : 'null');
const json = (v: unknown) => (v === undefined ? 'null' : `${letterale(JSON.stringify(v))}::jsonb`);

interface Tabella {
  nome: string;
  colonne: string[];
  righe: string[][];
}

function tabella<T>(nome: string, dati: T[], colonne: Record<string, (x: T) => string>): Tabella {
  const voci = Object.entries(colonne);
  return { nome, colonne: voci.map(([c]) => c), righe: dati.map((x) => voci.map(([, valore]) => valore(x))) };
}

/** Come `tabella`, per le tabelle di un'organizzazione: mette davanti `organizzazione_id`. */
function diOrganizzazione<T>(nome: string, dati: T[], colonne: Record<string, (x: T) => string>): Tabella {
  return tabella(nome, dati, { organizzazione_id: () => letterale(ORGANIZZAZIONE.id), ...colonne });
}

const byte = (s: string) => new TextEncoder().encode(s).length;

/** Divide le tabelle di un gruppo in testi SQL di al massimo MAX_BYTE, intestazione compresa. */
function aPezzi(intestazione: string, tabelle: Tabella[], coda = ''): string[] {
  const pezzi: string[] = [];
  let chiusi = ''; // istruzioni complete del pezzo in costruzione
  let aperto = ''; // istruzione in costruzione, senza il punto e virgola
  const chiudiIstruzione = () => {
    if (aperto) chiusi += `${aperto}${coda};\n`;
    aperto = '';
  };
  const chiudiPezzo = () => {
    chiudiIstruzione();
    if (chiusi) pezzi.push(intestazione + chiusi);
    chiusi = '';
  };

  for (const t of tabelle) {
    const testa = `\ninsert into public.${t.nome} (${t.colonne.join(', ')}) values\n`;
    for (const valori of t.righe) {
      const riga = `  (${valori.join(', ')})`;
      const candidata = aperto ? `${aperto},\n${riga}` : testa + riga;
      if (byte(intestazione + chiusi + candidata + coda + ';\n') <= MAX_BYTE) {
        aperto = candidata;
        continue;
      }
      chiudiPezzo();
      aperto = testa + riga;
      if (byte(intestazione + aperto + coda + ';\n') > MAX_BYTE) throw new Error(`Riga troppo lunga in ${t.nome}`);
    }
    chiudiIstruzione();
  }
  chiudiPezzo();
  return pezzi;
}

/** Come si scrive in SQL ogni tabella che la semina di v0.3a e le aggiunte di v0.3b hanno in comune. */
const tabellaPaesi = (paesi: FileStruttura['paesi']) => tabella('paesi', paesi, {
  id: (p) => letterale(p.id),
  nome: (p) => letterale(p.nome),
  ordine: (p) => letterale(p.ordine),
});

const tabellaCompetizioni = (competizioni: FileStruttura['competizioni']) => tabella('competizioni', competizioni, {
  id: (c) => letterale(c.id),
  paese_id: (c) => letterale(c.paeseId),
  nome: (c) => letterale(c.nome),
  livello: (c) => letterale(c.livello),
  squadra_giovanile_principale: (c) => letterale(c.squadraGiovanilePrincipale),
  squadre_giovanili: (c) => testi(c.squadreGiovanili),
  zone: (c) => json(c.zone),
});

const tabellaGironi = (competizioni: FileStruttura['competizioni']) =>
  tabella('gironi', competizioni.flatMap((c) => c.gironi.map((g) => ({ ...g, competizioneId: c.id }))), {
    competizione_id: (g) => letterale(g.competizioneId),
    id: (g) => letterale(g.id),
    nome: (g) => letterale(g.nome),
    incluso: (g) => letterale(g.incluso),
    zone: (g) => json(g.zone),
  });

const COLONNE_RUOLI: Record<string, (r: FileStruttura['ruoli'][number]) => string> = {
  id: (r) => letterale(r.id),
  nome: (r) => letterale(r.nome),
  area: (r) => letterale(r.area),
  multiplo: (r) => letterale(r.multiplo),
  ordine: (r) => letterale(r.ordine),
  competizioni: (r) => testi(r.competizioni),
  fuori_standard: (r) => letterale(r.fuoriStandard ?? false),
  in_riga_di: (r) => letterale(r.inRigaDi),
  con_qualifica: (r) => letterale(r.conQualifica ?? false),
};

/** Ciò che si aggiorna in un ruolo già presente: il resto resta com'è. */
export const CODA_RUOLI = '\non conflict (id) do update set ordine = excluded.ordine, area_predefinita = excluded.area_predefinita';

/**
 * I ruoli per Italia ed estero: inserisce quelli nuovi e rimette in ordine tutti. Si può rilanciare.
 * Serve la colonna `area_predefinita` (migrazione 0005).
 */
export function generaRuoli({ ruoli }: FileStruttura): FileSeme {
  const t = tabella('ruoli', ruoli, { ...COLONNE_RUOLI, area_predefinita: (r) => letterale(r.areaPredefinita) });
  const intestazione = GENERATO +
    '-- Dopo la migrazione 0005. Si può rilanciare: inserisce i ruoli che mancano; di quelli già presenti\n' +
    '-- cambia solo `ordine` e `area_predefinita`. Tabella comune a tutte le organizzazioni.\n';
  const [sql, ...altri] = aPezzi(intestazione, [t], CODA_RUOLI);
  if (altri.length > 0) throw new Error('I ruoli non stanno in un file solo');
  return { nome: '91-ruoli.sql', sql };
}

const tabelleClub = ({ club, partecipazioni }: FileClub): Tabella[] => [
  diOrganizzazione('club', club, {
    id: (c) => letterale(c.id),
    nome: (c) => letterale(c.nome),
    citta: (c) => letterale(c.citta),
    paese_id: (c) => letterale(c.paeseId),
    colori: (c) => testi(c.colori),
    sigla: (c) => letterale(c.sigla),
  }),
  diOrganizzazione('partecipazioni', partecipazioni, {
    club_id: (p) => letterale(p.clubId),
    competizione_id: (p) => letterale(p.competizioneId),
    stagione: (p) => letterale(p.stagione),
    girone_id: (p) => letterale(p.gironeId),
  }),
];

const idClassifica = (c: FileClassifica) => [c.competizioneId, c.stagione, c.gironeId].filter(Boolean).join('-');

const licenza = (classifiche: FileClassifica[]) => [
  '-- Classifiche da Wikipedia in italiano, distribuite con licenza CC BY-SA 4.0',
  '-- (https://creativecommons.org/licenses/by-sa/4.0/deed.it). Dati rielaborati.',
  '-- I dati inventati stanno in altri file e non ricadono sotto questa licenza.',
  ...classifiche.map((c) => `-- ${c.attribuzione.titolo}: ${c.attribuzione.url}`),
  '',
].join('\n');

const tabelleClassifiche = (classifiche: FileClassifica[]): Tabella[] => [
  diOrganizzazione('classifiche', classifiche, {
    id: (c) => letterale(idClassifica(c)),
    competizione_id: (c) => letterale(c.competizioneId),
    stagione: (c) => letterale(c.stagione),
    girone_id: (c) => letterale(c.gironeId),
    fonte: (c) => letterale(c.attribuzione.fonte),
    titolo: (c) => letterale(c.attribuzione.titolo),
    url: (c) => letterale(c.attribuzione.url),
    revid: (c) => letterale(c.attribuzione.revid),
    data_versione: (c) => letterale(c.attribuzione.dataVersione),
    licenza: (c) => letterale(c.attribuzione.licenza),
    licenza_url: (c) => letterale(c.attribuzione.licenzaUrl),
    segnaposto: (c) => letterale(c.attribuzione.segnaposto ?? false),
  }),
  diOrganizzazione('righe_classifica', classifiche.flatMap((c) => c.righe.map((r) => ({ ...r, classifica: idClassifica(c) }))), {
    classifica_id: (r) => letterale(r.classifica),
    club_id: (r) => letterale(r.clubId),
    posizione: (r) => letterale(r.posizione),
    punti: (r) => letterale(r.punti),
    giocate: (r) => letterale(r.giocate),
  }),
];

const GENERATO = '-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.\n';

export function generaSeme({ struttura, club, classifiche, generati }: IngressoSeme): Seme {
  const riferimento = generati.dataRiferimento;
  if (!riferimento) throw new Error('generati.json senza dataRiferimento');
  const giorniPrima = (n: number) =>
    letterale(new Date(Date.parse(`${riferimento}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10));

  const inventati = '-- Dati inventati della demo (i nomi dei club sono veri).\n';
  const gruppi: { nome: string; intestazione: string; tabelle: Tabella[] }[] = [
    {
      nome: 'organizzazione',
      intestazione: '',
      tabelle: [tabella('organizzazioni', [ORGANIZZAZIONE], {
        id: (o) => letterale(o.id),
        nome: (o) => letterale(o.nome),
        data_riferimento: () => letterale(riferimento),
      })],
    },
    {
      nome: 'configurazione',
      intestazione: '-- Tabelle comuni a tutte le organizzazioni.\n',
      tabelle: [
        tabellaPaesi(struttura.paesi),
        tabellaCompetizioni(struttura.competizioni),
        tabellaGironi(struttura.competizioni),
        tabella('ruoli', struttura.ruoli, COLONNE_RUOLI),
      ],
    },
    {
      nome: 'club',
      intestazione: '-- Club veri, stemmi segnaposto.\n',
      tabelle: tabelleClub(club),
    },
    {
      nome: 'classifiche',
      intestazione: licenza(classifiche),
      tabelle: tabelleClassifiche(classifiche),
    },
    {
      nome: 'persone',
      intestazione: inventati,
      tabelle: [diOrganizzazione('persone', generati.persone, {
        id: (p) => letterale(p.id),
        nome: (p) => letterale(p.nome),
        cognome: (p) => letterale(p.cognome),
        profili: (p) => json(p.profili ?? []),
      })],
    },
    {
      nome: 'fonti',
      intestazione: inventati,
      tabelle: [diOrganizzazione('fonti', generati.fonti, {
        id: (f) => letterale(f.id),
        nome: (f) => letterale(f.nome),
        tipo: (f) => letterale(f.tipo),
        indirizzo: (f) => letterale(f.indirizzo),
      })],
    },
    {
      nome: 'incarichi',
      intestazione: inventati,
      tabelle: [diOrganizzazione('incarichi', generati.incarichi, {
        id: (i) => letterale(i.id),
        persona_id: (i) => letterale(i.personaId),
        club_id: (i) => letterale(i.clubId),
        ruolo_id: (i) => letterale(i.ruoloId),
        dalla: (i) => letterale(i.dalla),
        alla: (i) => letterale(i.alla),
        inizio: (i) => letterale(i.inizio),
        fine: (i) => letterale(i.fine),
        qualifica: (i) => letterale(i.qualifica),
        fonte_id: (i) => letterale(i.fonteId),
        verificato_il: (i) => giorniPrima(i.verificatoGiorniFa),
        attendibilita: (i) => letterale(i.attendibilita),
      })],
    },
    {
      nome: 'ruoli-vacanti',
      intestazione: inventati,
      tabelle: [diOrganizzazione('ruoli_vacanti', generati.vacanti, {
        id: (v) => letterale(v.id),
        club_id: (v) => letterale(v.clubId),
        ruolo_id: (v) => letterale(v.ruoloId),
        stagione: (v) => letterale(v.stagione),
        fonte_id: (v) => letterale(v.fonteId),
        verificato_il: (v) => giorniPrima(v.verificatoGiorniFa),
        nota: (v) => letterale(v.nota),
        dal: (v) => letterale(v.dal),
      })],
    },
    {
      nome: 'periodi-calciatore',
      intestazione: inventati,
      tabelle: [diOrganizzazione('periodi_calciatore', generati.carriere, {
        id: (c) => letterale(c.id),
        persona_id: (c) => letterale(c.personaId),
        club_id: (c) => letterale(c.clubId),
        dalla: (c) => letterale(c.dalla),
        alla: (c) => letterale(c.alla),
        fonte_id: (c) => letterale(c.fonteId),
        verificato_il: (c) => giorniPrima(c.verificatoGiorniFa),
        attendibilita: (c) => letterale(c.attendibilita),
      })],
    },
  ];

  const file: FileSeme[] = gruppi
    .flatMap((g) => aPezzi(GENERATO + g.intestazione, g.tabelle).map((sql) => ({ nome: g.nome, sql })))
    .map((f, i) => ({ nome: `${String(i + 1).padStart(2, '0')}-${f.nome}.sql`, sql: f.sql }));

  const conteggi = gruppi.flatMap((g) => g.tabelle.map((t): [string, number] => [t.nome, t.righe.length]));
  return { file, conteggi };
}

const COMUNI = new Set(['paesi', 'competizioni', 'gironi', 'ruoli']);
/** Vuote dopo la semina. */
const VUOTE = ['membri', 'registro_azioni', 'proposte'];
/** Chiave di ordinamento di ogni tabella, dove non è `id`. */
const CHIAVI: Record<string, string[]> = {
  gironi: ['competizione_id', 'id'],
  partecipazioni: ['club_id', 'stagione'],
  righe_classifica: ['classifica_id', 'club_id'],
  membri: ['utente_id'],
};
/** Chiavi non testuali: senza collate. */
const NON_TESTO = new Set(['membri', 'registro_azioni', 'proposte']);

/**
 * CONTROLLO.sql: righe e md5 di ogni tabella. `collate "C"` rende l'ordine uguale su ogni installazione.
 * Di `organizzazioni` si lascia fuori `creata_il`, che cambia a ogni caricamento.
 */
export function testoControllo({ conteggi }: Seme): string {
  const tabelle = [...conteggi.map(([t]) => t), ...VUOTE];
  const righe = tabelle.map((t) => {
    const colonne = t === 'organizzazioni' ? 'id, nome, data_riferimento' : '*';
    const dove = COMUNI.has(t)
      ? ''
      : ` where ${t === 'organizzazioni' ? 'id' : 'organizzazione_id'} = '${ORGANIZZAZIONE.id}'`;
    const ordine = (CHIAVI[t] ?? ['id']).map((c) => `t.${c}${NON_TESTO.has(t) ? '' : ' collate "C"'}`).join(', ');
    return `select '${t}' as tabella, count(*) as righe,\n` +
      `  md5(string_agg(row_to_json(t)::text, E'\\n' order by ${ordine})) as md5\n` +
      `from (select ${colonne} from public.${t}${dove}) t`;
  });
  return GENERATO +
    '-- Da eseguire dopo la semina: ogni riga deve coincidere con la tabella di CONTEGGI.md.\n' +
    '-- Solo lettura.\n\n' +
    righe.join('\nunion all\n') + ';\n';
}

/** CONTEGGI.md: righe e md5 attesi dopo la semina. */
export function testoConteggi(seme: Seme): string {
  const valide = IMPRONTE.semina === improntaSemina(seme);
  const tutte: [string, number][] = [...seme.conteggi, ...VUOTE.map((t): [string, number] => [t, 0])];
  const md5 = (t: string, righe: number) =>
    righe === 0 ? 'vuoto' : valide && IMPRONTE.tabelle[t] ? `\`${IMPRONTE.tabelle[t]}\`` : 'da misurare';
  return [
    '# Conteggi e impronte attesi dopo la semina',
    '',
    'Generato da `npm run genera-seed`: non modificare a mano.',
    '',
    `Si applicano in ordine i ${seme.file.length} file \`NN-nome.sql\`, dopo le migrazioni, una sola volta.`,
    'Poi si esegue `CONTROLLO.sql` e si confrontano righe e md5 con questa tabella («vuoto» = md5 NULL).',
    'Impronte misurate su PostgreSQL 17.',
    '',
    '| Tabella | Righe | md5 |',
    '|---|---:|---|',
    ...tutte.map(([t, n]) => `| \`${t}\` | ${n} | ${md5(t, n)} |`),
    '',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// v0.3b: aggiunta dei club reali
// ---------------------------------------------------------------------------

export interface IngressoAggiunta {
  struttura: FileStruttura;
  club: FileClub;
  classifiche: FileClassifica[];
}

export interface Aggiunta {
  /** Soli inserimenti: una riga già presente resta com'è. */
  file: FileSeme[];
  /** L'unico file che modifica righe esistenti: attiva i gironi già nel database. */
  aggiornamento: FileSeme;
  /** Righe inserite per tabella. */
  conteggi: [tabella: string, righe: number][];
}

const NON_TOCCARE = '\non conflict do nothing';

export function generaAggiunta({ struttura, club, classifiche }: IngressoAggiunta): Aggiunta {
  const nuove = struttura.competizioni.filter((c) => V03B.competizioni.includes(c.id));
  const gruppi: { nome: string; intestazione: string; tabelle: Tabella[] }[] = [
    {
      nome: 'configurazione',
      intestazione: '-- Tabelle comuni a tutte le organizzazioni.\n',
      tabelle: [tabellaCompetizioni(nuove), tabellaGironi(nuove)],
    },
    { nome: 'club', intestazione: '-- Club veri, stemmi segnaposto, senza persone.\n', tabelle: tabelleClub(club) },
    { nome: 'classifiche', intestazione: licenza(classifiche), tabelle: tabelleClassifiche(classifiche) },
  ];
  const file = gruppi
    .flatMap((g) => aPezzi(GENERATO + g.intestazione, g.tabelle, NON_TOCCARE).map((sql) => ({ nome: g.nome, sql })))
    .map((f, i) => ({ nome: `${String(i + 1).padStart(2, '0')}-${f.nome}.sql`, sql: f.sql }));

  const aggiornamenti = Object.entries(V03B.gironiAttivati).flatMap(([competizioneId, ids]) => ids.map((id) => {
    const girone = struttura.competizioni.find((c) => c.id === competizioneId)?.gironi.find((g) => g.id === id);
    if (!girone?.incluso) throw new Error(`Girone da attivare assente o non incluso: ${competizioneId}/${id}`);
    return `update public.gironi set incluso = true, zone = ${json(girone.zone)}\n` +
      `  where competizione_id = ${letterale(competizioneId)} and id = ${letterale(id)} and not incluso;\n`;
  }));
  const aggiornamento = {
    nome: '90-AGGIORNA-gironi.sql',
    sql: GENERATO +
      '-- ATTENZIONE: non è additivo. Modifica righe già nel database: i gironi B-I di Serie D, seminati\n' +
      '-- come non inclusi e senza zone. Senza questo file i loro club entrano ma i gironi restano chiusi.\n' +
      '-- Cambia solo i gironi ancora non inclusi.\n\n' + aggiornamenti.join(''),
  };

  const conteggi = gruppi.flatMap((g) => g.tabelle.map((t): [string, number] => [t.nome, t.righe.length]));
  return { file, aggiornamento, conteggi };
}

/** CONTEGGI.md dell'aggiunta: righe inserite e totali, partendo dalla semina di v0.3a. */
export function testoConteggiAggiunta(base: Seme, aggiunta: Aggiunta): string {
  const prima = Object.fromEntries(base.conteggi);
  return [
    '# Conteggi attesi dopo l’aggiunta di v0.3b (club reali)',
    '',
    'Generato da `npm run genera-seed`: non modificare a mano.',
    '',
    `Si parte da un database con la sola semina di v0.3a. Si applicano in ordine i ${aggiunta.file.length} file \`NN-nome.sql\`,`,
    `che inseriscono soltanto (\`on conflict do nothing\`), e poi \`${aggiunta.aggiornamento.nome}\`, che **modifica**`,
    `${Object.values(V03B.gironiAttivati).flat().length} gironi già presenti. Poi si esegue \`CONTROLLO.sql\`. Le altre tabelle non cambiano.`,
    '',
    '| Tabella | Righe inserite | Totale dopo |',
    '|---|---:|---:|',
    ...aggiunta.conteggi.map(([t, n]) => `| \`${t}\` | ${n} | ${prima[t] + n} |`),
    '',
    `Gironi inclusi dopo l’aggiornamento: ${prima.gironi + Object.fromEntries(aggiunta.conteggi).gironi}.`,
    '',
    '`91-ruoli.sql` è un passo a parte, **dopo la migrazione 0005**, e si può rilanciare: questi conteggi non lo riguardano.',
    '',
  ].join('\n');
}

/** CONTROLLO.sql dell'aggiunta: solo righe, da confrontare con CONTEGGI.md. */
export function testoControlloAggiunta({ conteggi }: Aggiunta): string {
  const righe = conteggi.map(([t]) => {
    const dove = COMUNI.has(t) ? '' : ` where organizzazione_id = '${ORGANIZZAZIONE.id}'`;
    return `select '${t}' as tabella, count(*) as righe from public.${t}${dove}`;
  });
  return GENERATO + '-- Solo lettura.\n\n' + [
    ...righe,
    "select 'gironi inclusi', count(*) from public.gironi where incluso",
  ].join('\nunion all\n') + ';\n';
}

// ---------------------------------------------------------------------------
// v0.3b: club dei campionati esteri
// ---------------------------------------------------------------------------

export interface IngressoEstero {
  struttura: FileStruttura;
  club: FileClub;
}

/** Soli inserimenti, senza persone, classifiche né gironi: si può rilanciare. */
export function generaEstero({ struttura, club }: IngressoEstero): Omit<Aggiunta, 'aggiornamento'> {
  const paesi = struttura.paesi.filter((p) => ESTERO.paesi.includes(p.id));
  const competizioni = struttura.competizioni.filter((c) => ESTERO.competizioni.includes(c.id));
  const gruppi: { nome: string; intestazione: string; tabelle: Tabella[] }[] = [
    {
      nome: 'configurazione',
      intestazione: '-- Tabelle comuni a tutte le organizzazioni.\n',
      tabelle: [tabellaPaesi(paesi), tabellaCompetizioni(competizioni)],
    },
    { nome: 'club', intestazione: '-- Club veri, stemmi segnaposto, senza persone.\n', tabelle: tabelleClub(club) },
  ];
  const file = gruppi
    .flatMap((g) => aPezzi(GENERATO + g.intestazione, g.tabelle, NON_TOCCARE).map((sql) => ({ nome: g.nome, sql })))
    .map((f, i) => ({ nome: `${String(i + 1).padStart(2, '0')}-${f.nome}.sql`, sql: f.sql }));
  const conteggi = gruppi.flatMap((g) => g.tabelle.map((t): [string, number] => [t.nome, t.righe.length]));
  return { file, conteggi };
}

/** CONTEGGI.md dell'estero: righe inserite e totali, partendo dalla semina di v0.3a più l'aggiunta di v0.3b. */
export function testoConteggiEstero(base: Seme, aggiunta: Aggiunta, estero: Pick<Aggiunta, 'file' | 'conteggi'>): string {
  const prima = Object.fromEntries(base.conteggi);
  const poi = Object.fromEntries(aggiunta.conteggi);
  return [
    '# Conteggi attesi dopo i club esteri',
    '',
    'Generato da `npm run genera-seed`: non modificare a mano.',
    '',
    `Dopo le migrazioni 0001-0005, la semina di v0.3a e l’aggiunta di v0.3b, si applicano in ordine i ${estero.file.length} file`,
    '`NN-nome.sql`. Inseriscono soltanto (`on conflict do nothing`): si possono rilanciare.',
    '',
    '| Tabella | Righe inserite | Totale dopo |',
    '|---|---:|---:|',
    ...estero.conteggi.map(([t, n]) => `| \`${t}\` | ${n} | ${prima[t] + (poi[t] ?? 0) + n} |`),
    '',
    'I totali valgono per un database che ha solo quelle semine. Su uno già in uso si controlla che ogni',
    'tabella cresca delle righe inserite. Per contare:',
    '',
    '```sql',
    estero.conteggi.map(([t]) => `select '${t}' as tabella, count(*) from public.${t}` +
      (COMUNI.has(t) ? '' : ` where organizzazione_id = '${ORGANIZZAZIONE.id}'`)).join('\nunion all\n') + ';',
    '```',
    '',
  ].join('\n');
}

export const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');

function leggiDemo(radice: string) {
  const demo = join(radice, 'src/data/demo');
  const leggi = (percorso: string) => JSON.parse(readFileSync(join(demo, percorso), 'utf8'));
  const nomi = readdirSync(join(demo, 'classifiche')).filter((n) => n.endsWith('.json')).sort();
  const classifiche = (tieni: (nome: string) => boolean): FileClassifica[] =>
    nomi.filter(tieni).map((n) => leggi(`classifiche/${n}`));
  return { leggi, classifiche, struttura: leggi('struttura.json') as FileStruttura };
}

/** I dati della semina di v0.3a: ciò che v0.3b aggiunge è lasciato fuori. */
export function leggiIngresso(radice = RADICE): IngressoSeme {
  const { leggi, classifiche, struttura } = leggiDemo(radice);
  return {
    struttura: {
      ...struttura,
      paesi: struttura.paesi.filter((p) => !ESTERO.paesi.includes(p.id)),
      // I soli ruoli di allora, con l'ordine di allora.
      ruoli: struttura.ruoli
        .filter((r) => r.id in V03B.ordineRuoliDiPrima)
        .map((r) => ({ ...r, ordine: V03B.ordineRuoliDiPrima[r.id] })),
      competizioni: struttura.competizioni
        .filter((c) => !V03B.competizioni.includes(c.id) && !ESTERO.competizioni.includes(c.id))
        .map((c) => ({
          ...c,
          gironi: c.gironi.map((g) =>
            (V03B.gironiAttivati[c.id]?.includes(g.id) ? { id: g.id, nome: g.nome, incluso: false } : g)),
        })),
    },
    club: leggi('club.json'),
    generati: leggi('generati.json'),
    classifiche: classifiche((n) => V03B.classificheBase.includes(n)),
  };
}

export function leggiAggiunta(radice = RADICE): IngressoAggiunta {
  const { leggi, classifiche, struttura } = leggiDemo(radice);
  return { struttura, club: leggi('club-reali.json'), classifiche: classifiche((n) => !V03B.classificheBase.includes(n)) };
}

export function leggiEstero(radice = RADICE): IngressoEstero {
  const { leggi, struttura } = leggiDemo(radice);
  return { struttura, club: leggi('club-esteri.json') };
}

function principale(): void {
  const cartella = join(RADICE, 'supabase/seed');
  const seme = generaSeme(leggiIngresso());
  mkdirSync(cartella, { recursive: true });
  for (const n of readdirSync(cartella)) if (/^\d{2}-.*\.sql$/.test(n)) rmSync(join(cartella, n));
  for (const f of seme.file) writeFileSync(join(cartella, f.nome), f.sql);
  writeFileSync(join(cartella, 'CONTROLLO.sql'), testoControllo(seme));
  writeFileSync(join(cartella, 'CONTEGGI.md'), testoConteggi(seme));
  console.log(`${seme.file.length} file in supabase/seed/`);
  for (const [t, n] of seme.conteggi) console.log(`  ${t}: ${n}`);

  const v03b = join(cartella, 'v03b');
  const aggiunta = generaAggiunta(leggiAggiunta());
  rmSync(v03b, { recursive: true, force: true });
  mkdirSync(v03b, { recursive: true });
  const ruoli = generaRuoli(leggiAggiunta().struttura);
  for (const f of [...aggiunta.file, aggiunta.aggiornamento, ruoli]) writeFileSync(join(v03b, f.nome), f.sql);
  writeFileSync(join(v03b, 'CONTROLLO.sql'), testoControlloAggiunta(aggiunta));
  writeFileSync(join(v03b, 'CONTEGGI.md'), testoConteggiAggiunta(seme, aggiunta));
  console.log(`${aggiunta.file.length} file additivi, 1 di aggiornamento e ${ruoli.nome} in supabase/seed/v03b/`);
  for (const [t, n] of aggiunta.conteggi) console.log(`  ${t}: +${n}`);

  // Dentro v03b/, svuotata qui sopra.
  const cartellaEstero = join(v03b, 'estero');
  const estero = generaEstero(leggiEstero());
  mkdirSync(cartellaEstero);
  for (const f of estero.file) writeFileSync(join(cartellaEstero, f.nome), f.sql);
  writeFileSync(join(cartellaEstero, 'CONTEGGI.md'), testoConteggiEstero(seme, aggiunta, estero));
  console.log(`${estero.file.length} file additivi in supabase/seed/v03b/estero/`);
  for (const [t, n] of estero.conteggi) console.log(`  ${t}: +${n}`);
}

// Solo se lanciato come comando: i test importano le funzioni senza scrivere niente.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principale();
