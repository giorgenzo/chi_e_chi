// Validazione del contenuto di una proposta: da un JSON qualsiasi (`proposte.contenuto`, `proposte.fonte`) al tipo
// fissato in tipi.ts, oppure l'elenco di ciò che non torna. Controlla la FORMA (campi, stagioni, date, coerenza
// tra data e stagione); l'esistenza di club, ruoli e persone la controlla chi scrive nel catalogo.
// Le regole sono le stesse della funzione SQL `approva_proposta`.
import { stagioneDellaData, stagioneValida } from '../domain/stagioni';
import { TIPI_CAMBIO } from '../domain/novita';
import {
  TIPI_FONTE, type AttendibilitaProposta, type CampiIncarico, type ContenutoProposta, type FonteProposta,
  type PersonaProposta,
  type Proposta, type RigaProposta, type StatoProposta, type TipoFonteProposta, type TipoProposta,
} from './tipi';

type Oggetto = Record<string, unknown>;
const èOggetto = (v: unknown): v is Oggetto => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Un testo non vuoto (tolti gli spazi ai bordi), oppure niente. */
function testo(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t === '' ? undefined : t;
}

/** «AAAA-MM-GG» di un giorno che esiste. */
export function dataValida(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

class Raccolta {
  readonly problemi: string[] = [];
  errore(frase: string) { this.problemi.push(frase); }

  testoObbligatorio(v: unknown, nome: string): string {
    const t = testo(v);
    if (t === undefined) this.errore(`Manca ${nome}.`);
    return t ?? '';
  }

  stagione(v: unknown, nome: string): string {
    if (typeof v !== 'string' || !stagioneValida(v)) {
      this.errore(`${nome} non è una stagione valida (serve per esempio 2026-27).`);
      return '';
    }
    return v;
  }

  /** Data facoltativa: se c'è deve esistere. */
  data(v: unknown, nome: string): string | undefined {
    if (v === undefined || v === null || v === '') return undefined;
    if (!dataValida(v)) { this.errore(`La data «${nome}» non è valida (serve AAAA-MM-GG).`); return undefined; }
    return v;
  }
}

function leggiPersona(v: unknown, r: Raccolta): PersonaProposta {
  if (!èOggetto(v)) { r.errore('Manca la persona.'); return { id: '' }; }
  const id = testo(v.id);
  if (id !== undefined) return { id };
  const nome = testo(v.nome);
  const cognome = testo(v.cognome);
  if (nome === undefined || cognome === undefined) r.errore('Alla persona nuova mancano nome o cognome.');
  const nazionalita = testo(v.nazionalita);
  return { nome: nome ?? '', cognome: cognome ?? '', ...(nazionalita ? { nazionalita } : {}) };
}

/** Qualifica ufficiale, aree e responsabile: ciò che è vuoto non c'è. */
function leggiCampi(dopo: Oggetto, r: Raccolta): CampiIncarico {
  const dicitura = testo(dopo.dicitura);
  const responsabile = testo(dopo.responsabile);
  let area: string[] = [];
  if (Array.isArray(dopo.area) && dopo.area.every((a) => typeof a === 'string')) {
    area = [...new Set(dopo.area.flatMap((a) => testo(a) ?? []))];
  } else if (dopo.area !== undefined && dopo.area !== null) r.errore('L’area geografica deve essere un elenco.');
  return { ...(dicitura ? { dicitura } : {}), ...(area.length > 0 ? { area } : {}), ...(responsabile ? { responsabile } : {}) };
}

/** Il contenuto di un tipo, o i problemi. */
export function leggiContenuto(tipo: TipoProposta, grezzo: unknown): { contenuto?: ContenutoProposta; problemi: string[] } {
  const r = new Raccolta();
  if (!èOggetto(grezzo) || !('prima' in grezzo) || !('dopo' in grezzo)) {
    return { problemi: ['La proposta è incompleta: non si capisce che cosa cambia.'] };
  }
  const { prima, dopo } = grezzo;
  if (!èOggetto(dopo)) return { problemi: ['La proposta è incompleta: manca il dato nuovo.'] };
  let contenuto: ContenutoProposta | undefined;

  if (tipo === 'nuovo-incarico') {
    const persona = leggiPersona(dopo.persona, r);
    const clubId = r.testoObbligatorio(dopo.clubId, 'il club');
    const ruoloId = r.testoObbligatorio(dopo.ruoloId, 'il ruolo');
    const dalla = r.stagione(dopo.dalla, 'La stagione di inizio');
    const inizio = r.data(dopo.inizio, 'inizio');
    if (inizio && dalla && stagioneDellaData(inizio) !== dalla) r.errore('La data di inizio non cade nella stagione indicata.');
    const qualifica = testo(dopo.qualifica);
    contenuto = {
      tipo, prima: null,
      dopo: {
        persona, clubId, ruoloId, dalla, ...(inizio ? { inizio } : {}), ...(qualifica ? { qualifica } : {}),
        ...leggiCampi(dopo, r),
      },
    };
  } else if (tipo === 'uscita') {
    const incaricoId = èOggetto(prima) ? r.testoObbligatorio(prima.incaricoId, 'l’incarico che finisce') : (r.errore('Manca l’incarico che finisce.'), '');
    const fine = r.data(dopo.fine, 'fine');
    if (!fine) r.errore('Manca la data di fine.');
    const alla = dopo.alla === undefined || dopo.alla === '' ? undefined : r.stagione(dopo.alla, 'La stagione finale');
    if (fine && alla && stagioneDellaData(fine) !== alla) r.errore('La data di fine non cade nell’ultima stagione indicata.');
    contenuto = { tipo, prima: { incaricoId }, dopo: { fine: fine ?? '', ...(alla ? { alla } : {}) } };
  } else if (tipo === 'ruolo-vacante') {
    const incaricoId = èOggetto(prima) ? testo(prima.incaricoId) : undefined;
    const clubId = r.testoObbligatorio(dopo.clubId, 'il club');
    const ruoloId = r.testoObbligatorio(dopo.ruoloId, 'il ruolo');
    const stagione = r.stagione(dopo.stagione, 'La stagione');
    const dal = r.data(dopo.dal, 'dal');
    if (dal && stagione && stagioneDellaData(dal) !== stagione) r.errore('La data «dal» non cade nella stagione indicata.');
    const nota = testo(dopo.nota);
    contenuto = {
      tipo, prima: incaricoId ? { incaricoId } : {},
      dopo: { clubId, ruoloId, stagione, ...(dal ? { dal } : {}), ...(nota ? { nota } : {}) },
    };
  } else {
    const incaricoId = èOggetto(prima) ? r.testoObbligatorio(prima.incaricoId, 'l’incarico che cambia') : (r.errore('Manca l’incarico che cambia.'), '');
    const ruoloId = r.testoObbligatorio(dopo.ruoloId, 'il ruolo nuovo');
    const dalla = r.stagione(dopo.dalla, 'La stagione di inizio');
    const inizio = r.data(dopo.inizio, 'inizio');
    if (inizio && dalla && stagioneDellaData(inizio) !== dalla) r.errore('La data di inizio non cade nella stagione indicata.');
    contenuto = { tipo, prima: { incaricoId }, dopo: { ruoloId, dalla, ...(inizio ? { inizio } : {}), ...leggiCampi(dopo, r) } };
  }
  return r.problemi.length > 0 ? { problemi: r.problemi } : { contenuto, problemi: [] };
}

/** La Fonte di una proposta, o i problemi. Senza indirizzo vale solo la Conferma interna. */
export function leggiFonte(grezza: unknown): { fonte?: FonteProposta; problemi: string[] } {
  if (!èOggetto(grezza)) return { problemi: ['La proposta non ha una fonte.'] };
  const problemi: string[] = [];
  const tipo = TIPI_FONTE.find((t) => t === grezza.tipo);
  if (!tipo) problemi.push('La fonte ha un tipo che non conosco.');
  const nome = testo(grezza.nome);
  if (!nome) problemi.push('La fonte non ha un nome.');
  const url = testo(grezza.url);
  if (tipo && tipo !== 'conferma-interna' && !url) problemi.push('La fonte non ha un indirizzo.');
  const verificatoIl = testo(grezza.verificatoIl);
  if (verificatoIl && !dataValida(verificatoIl)) problemi.push('La data di verifica non è valida.');
  if (problemi.length > 0 || !tipo || !nome) return { problemi };
  return { fonte: { tipo, nome, ...(url ? { url } : {}), ...(verificatoIl ? { verificatoIl } : {}) }, problemi: [] };
}

const STATI: StatoProposta[] = ['in-attesa', 'approvata', 'scartata'];
const ATTENDIBILITA: AttendibilitaProposta[] = ['alta', 'media', 'fonti-discordanti', 'da-verificare'];

/** Da una riga di `proposte` alla proposta. Una riga illeggibile non fa cadere l'elenco: porta i suoi `problemi`. */
export function leggiProposta(riga: RigaProposta): Proposta {
  const problemi: string[] = [];
  const tipo = TIPI_CAMBIO.find((t) => t === riga.tipo);
  const stato = STATI.find((s) => s === riga.stato);
  if (!tipo) problemi.push('Il tipo di proposta non è riconosciuto.');
  const letto = tipo ? leggiContenuto(tipo, riga.contenuto) : { problemi: [] as string[] };
  problemi.push(...letto.problemi);
  const fonte = leggiFonte(riga.fonte);
  // Senza fonte una proposta non si può approvare, ma si vede e si può scartare.
  problemi.push(...fonte.problemi);
  return {
    id: riga.id,
    tipo: tipo ?? 'nuovo-incarico',
    stato: stato ?? 'in-attesa',
    ...('contenuto' in letto && letto.contenuto ? { contenuto: letto.contenuto } : {}),
    ...(fonte.fonte ? { fonte: fonte.fonte } : {}),
    ...(ATTENDIBILITA.find((a) => a === riga.attendibilita) ? { attendibilita: riga.attendibilita as AttendibilitaProposta } : {}),
    problemi,
    creataDa: riga.creata_da,
    creataIl: riga.creata_il,
    ...(riga.decisa_da ? { decisaDa: riga.decisa_da } : {}),
    ...(riga.decisa_il ? { decisaIl: riga.decisa_il } : {}),
    ...(riga.nota ? { nota: riga.nota } : {}),
  };
}

/** Un tipo di fonte in parole. */
export const ETICHETTA_TIPO_FONTE: Record<TipoFonteProposta, string> = {
  'sito-ufficiale': 'Sito ufficiale',
  comunicato: 'Comunicato',
  articolo: 'Articolo',
  'conferma-interna': 'Conferma interna',
};
