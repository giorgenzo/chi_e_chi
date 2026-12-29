// Lettura del file scelto, tutta nel browser: il file non va su nessun server.
// Si leggono SOLO le colonne del modello. Di ogni altra colonna (telefono, email, social, contatti, classifica…)
// si conta quante celle sono piene e il contenuto non esce da qui: né nelle righe, né negli errori.
// Le librerie si caricano solo al momento della lettura.
import { chiave } from './testo';

export const DIMENSIONE_MASSIMA = 5 * 1024 * 1024;
export const RIGHE_MASSIME = 3000;
export const FOGLIO = 'Incarichi';

export const COLONNE = [
  'stagione', 'competizione', 'girone', 'club', 'ruolo', 'stato', 'nome', 'cognome', 'attendibilita', 'fonte_url',
  'tipo_fonte', 'data_verifica', 'qualifica', 'incarico_originale', 'area_geografica', 'responsabile_diretto', 'dal', 'al', 'nazionalita', 'linkedin', 'note',
] as const;
export type Colonna = (typeof COLONNE)[number];

/** Le intestazioni del modello .xlsx che differiscono dal nome tecnico (specifica, §9). */
const DEL_MODELLO: Partial<Record<Colonna, string>> = {
  fonte_url: 'Fonte (link)',
  qualifica: 'Squadra seguita',
  incarico_originale: 'Incarico come scritto dalla fonte',
};

const INTESTAZIONI = new Map<string, Colonna>([
  ...COLONNE.map((c) => [chiave(c), c] as const),
  ...Object.entries(DEL_MODELLO).map(([c, testo]) => [chiave(testo), c as Colonna] as const),
  // Nei modelli nuovi l'incarico come scritto dalla fonte si chiama così («Qualifica» da sola è la squadra seguita).
  [chiave('Qualifica ufficiale'), 'incarico_originale'],
]);

/** Senza queste colonne il file non si può leggere («girone» e «stato» possono mancare). */
const NECESSARIE: Colonna[] = [
  'stagione', 'competizione', 'club', 'ruolo', 'nome', 'cognome', 'attendibilita', 'fonte_url', 'tipo_fonte', 'data_verifica',
];
const NOME_COLONNA: Partial<Record<Colonna, string>> = {
  stagione: 'Stagione', competizione: 'Competizione', club: 'Club', ruolo: 'Ruolo', nome: 'Nome', cognome: 'Cognome',
  attendibilita: 'Attendibilità', fonte_url: 'Fonte (link)', tipo_fonte: 'Tipo fonte', data_verifica: 'Data verifica',
};

/** Il file non si può leggere: il messaggio è già una frase da mostrare, senza contenuti del file. */
export class ErroreFile extends Error {
  constructor(messaggio: string) {
    super(messaggio);
    this.name = 'ErroreFile';
  }
}

/** Una cella: testo senza spazi ai bordi, oppure la data vera di Excel. */
export type Cella = string | Date;

export interface RigaFile {
  /** Il numero della riga nel foglio (l'intestazione è la 1). */
  numero: number;
  celle: Partial<Record<Colonna, Cella>>;
}

export interface FileLetto {
  righe: RigaFile[];
  /** Celle piene in colonne che non si leggono. */
  celleScartate: number;
}

/** Ciò che serve di un `File` del browser. */
export interface FileScelto {
  name: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

function cella(v: unknown): Cella | undefined {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? undefined : v;
  if (v === null || v === undefined) return undefined;
  const t = String(v).trim();
  return t === '' ? undefined : t;
}

/** Dalla tabella grezza (prima riga = intestazioni) alle righe con le sole colonne ammesse. */
export function daTabella(tabella: readonly (readonly unknown[])[]): FileLetto {
  const [testata = [], ...corpo] = tabella;
  const colonne = testata.map((v) => INTESTAZIONI.get(chiave(String(v ?? ''))));
  const presenti = new Set(colonne.filter((c): c is Colonna => c !== undefined));
  if (presenti.size < colonne.filter(Boolean).length) throw new ErroreFile('Nel file la stessa colonna compare due volte.');
  const mancanti = NECESSARIE.filter((c) => !presenti.has(c));
  if (mancanti.length > 0) {
    throw new ErroreFile(`Nella prima riga del file mancano le colonne: ${mancanti.map((c) => NOME_COLONNA[c]).join(', ')}.`);
  }

  let celleScartate = 0;
  const righe: RigaFile[] = [];
  corpo.forEach((valori, i) => {
    const celle: RigaFile['celle'] = {};
    valori.forEach((v, j) => {
      const contenuto = cella(v);
      if (contenuto === undefined) return;
      const colonna = colonne[j];
      if (colonna) celle[colonna] = contenuto;
      else celleScartate++;
    });
    if (Object.keys(celle).length > 0) righe.push({ numero: i + 2, celle });
  });
  if (righe.length === 0) throw new ErroreFile('Il file non ha righe da importare.');
  if (righe.length > RIGHE_MASSIME) {
    throw new ErroreFile(`Il file ha ${righe.length} righe: il massimo è ${RIGHE_MASSIME}. Dividilo in più file.`);
  }
  return { righe, celleScartate };
}

/** Il separatore del CSV: quello che compare di più nella riga delle intestazioni, fuori dalle virgolette. */
function separatore(testo: string): ';' | ',' {
  const testata = testo.slice(0, testo.search(/\r|\n|$/)).replace(/"[^"]*"/g, '');
  return testata.split(';').length >= testata.split(',').length ? ';' : ',';
}

async function leggiCsv(dati: ArrayBuffer): Promise<string[][]> {
  let testo: string;
  try {
    // `fatal`: un CSV salvato in un'altra codifica rovinerebbe accenti e nomi senza dirlo. Il BOM se ne va da solo.
    testo = new TextDecoder('utf-8', { fatal: true }).decode(dati);
  } catch {
    throw new ErroreFile('Il file .csv non è in UTF-8: in Excel salvalo come «CSV UTF-8».');
  }
  const { default: Papa } = await import('papaparse');
  const esito = Papa.parse<string[]>(testo, { delimiter: separatore(testo) });
  if (esito.errors.some((e) => e.type === 'Quotes')) {
    throw new ErroreFile('Il file .csv ha delle virgolette non chiuse: controllalo e riprova.');
  }
  return esito.data;
}

async function leggiXlsx(dati: ArrayBuffer): Promise<readonly (readonly unknown[])[]> {
  const { readSheet, SheetNotFoundError } = await import('read-excel-file/universal');
  try {
    return await readSheet(dati, FOGLIO);
  } catch (errore) {
    if (errore instanceof SheetNotFoundError) throw new ErroreFile(`Nel file manca il foglio «${FOGLIO}».`);
    throw new ErroreFile('Non riesco a leggere il file: deve essere un .xlsx non protetto da password.');
  }
}

/** Legge un .xlsx (foglio «Incarichi») o un .csv. I limiti si controllano prima di aprirlo. */
export async function leggiFile(file: FileScelto): Promise<FileLetto> {
  const estensione = /\.(xlsx|csv)$/i.exec(file.name)?.[1].toLowerCase();
  if (!estensione) throw new ErroreFile('Scegli un file .xlsx oppure .csv.');
  if (file.size > DIMENSIONE_MASSIMA) throw new ErroreFile('Il file supera i 5 MB: dividilo in più file.');
  const dati = await file.arrayBuffer();
  return daTabella(estensione === 'csv' ? await leggiCsv(dati) : await leggiXlsx(dati));
}
