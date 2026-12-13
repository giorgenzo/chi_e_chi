// Novità: i Cambi non si salvano in un file, si ricavano dagli Incarichi (`inizio`, `fine`)
// e dai Ruoli vacanti. «Oggi» è la data di riferimento dei dati, non quella del telefono.
import { AREE, ETICHETTA_AREA, nomeRuolo } from './etichette';
import type { Indice } from './indice';
import { ruoliPer } from './organigramma';
import { inCorso, stagioneDellaData } from './stagioni';
import type {
  Attendibilita, Classifica, Club, Competizione, DataIso, Fonte, Girone, Incarico, Paese, Persona,
  RiferimentoFonte, Ruolo, RuoloVacante,
} from './types';

export type TipoCambio = 'nuovo-incarico' | 'uscita' | 'ruolo-vacante' | 'cambio-ruolo';

export const TIPI_CAMBIO: TipoCambio[] = ['nuovo-incarico', 'uscita', 'ruolo-vacante', 'cambio-ruolo'];

export interface Cambio {
  id: string;
  tipo: TipoCambio;
  /** Giorno, "2026-11-04". */
  data: DataIso;
  /** Assente per un Ruolo vacante. */
  persona?: Persona;
  ruoloId: string;
  /** Nome del ruolo a schermo. Nel cambio di ruolo è quello nuovo. */
  ruolo: string;
  /** Solo nel cambio di ruolo. */
  ruoloPrecedenteId?: string;
  ruoloPrecedente?: string;
  club: Club;
  /** Paese della Competizione (il Vaduz sta sotto la Svizzera). */
  paese: Paese;
  competizione: Competizione;
  girone?: Girone;
  fonte: Fonte;
  /** Assente per un Ruolo vacante. */
  attendibilita?: Attendibilita;
  /** Per il pannello Fonte. */
  rif: RiferimentoFonte;
}

export interface FiltriNovita {
  paeseId?: string;
  competizioneId?: string;
  gironeId?: string;
  ruoloId?: string;
}

export interface RiepilogoSettimana {
  /** Primo e ultimo giorno dei 7, compresi. */
  dal: DataIso;
  al: DataIso;
  totale: number;
  perTipo: Record<TipoCambio, number>;
}

export interface OpzioneFiltro {
  id: string;
  nome: string;
}

/** Le voci dei filtri, coerenti con la scelta fatta: la schermata non le calcola. */
export interface OpzioniNovita {
  paesi: OpzioneFiltro[];
  competizioni: OpzioneFiltro[];
  /** Vuoto se non c'è una Competizione scelta o non ha gironi nella demo. */
  gironi: OpzioneFiltro[];
  ruoli: OpzioneFiltro[];
}

/** Entro quanti giorni la fine di un ruolo e l'inizio di un altro, nello stesso Club, sono un cambio di ruolo. */
export const GIORNI_CAMBIO_RUOLO = 30;

const GIORNO_MS = 24 * 60 * 60 * 1000;
const giorno = (iso: DataIso) => iso.slice(0, 10);
const millisecondi = (iso: DataIso) => Date.parse(`${giorno(iso)}T00:00:00Z`);
const distanzaGiorni = (a: DataIso, b: DataIso) => Math.abs(millisecondi(a) - millisecondi(b)) / GIORNO_MS;
const spostaGiorni = (iso: DataIso, n: number) => new Date(millisecondi(iso) + n * GIORNO_MS).toISOString().slice(0, 10);

/** IPOTESI: la data dell'istantanea della classifica più recente. */
export function dataRiferimento(classifiche: Pick<Classifica, 'attribuzione'>[]): DataIso {
  const date = classifiche.map((c) => giorno(c.attribuzione.dataVersione)).sort();
  if (date.length === 0) throw new Error('Nessuna classifica: manca la data di riferimento dei dati');
  return date[date.length - 1];
}

/**
 * Tutti i Cambi della stagione corrente fino a `oggi`, dal più recente.
 * - incarico con `inizio` → nuovo incarico; con `fine` → uscita;
 * - fine e inizio della stessa Persona nello stesso Club, in ruoli diversi e vicine → un solo cambio di ruolo;
 * - Ruolo vacante → dalla sua data `dal`, altrimenti dall'ultima uscita da quel ruolo nel Club,
 *   altrimenti dalla data di verifica (mai oltre `oggi`).
 * Un'uscita e il vacante che ne segue sono due Cambi distinti.
 */
export function ricavaCambi(indice: Indice, oggi: DataIso): Cambio[] {
  const passata = (d: DataIso) => giorno(d) <= giorno(oggi);
  const concluse = indice.incarichi.filter((i) => i.fine && passata(i.fine));
  const iniziate = indice.incarichi
    .filter((i) => i.inizio && passata(i.inizio))
    .sort((a, b) => a.inizio!.localeCompare(b.inizio!));
  const cambi: Cambio[] = [];

  const aggiungi = (o: {
    tipo: TipoCambio; data: DataIso; clubId: string; ruoloId: string; fonteId: string; rif: RiferimentoFonte;
    persona?: Persona; attendibilita?: Attendibilita; precedente?: Ruolo;
  }) => {
    const club = indice.clubPerId.get(o.clubId);
    const collocazione = indice.collocazione(o.clubId);
    const paese = collocazione && indice.paesi.find((p) => p.id === collocazione.competizione.paeseId);
    const ruolo = indice.ruoloPerId.get(o.ruoloId);
    const fonte = indice.fontePerId.get(o.fonteId);
    if (!club || !collocazione || !paese || !ruolo || !fonte) return;
    if (stagioneDellaData(o.data) !== indice.stagione) return;
    const { competizione, girone } = collocazione;
    cambi.push({
      id: `${o.tipo}:${o.rif.id}`,
      tipo: o.tipo,
      data: giorno(o.data),
      persona: o.persona,
      ruoloId: ruolo.id,
      ruolo: nomeRuolo(ruolo, competizione),
      ruoloPrecedenteId: o.precedente?.id,
      ruoloPrecedente: o.precedente && nomeRuolo(o.precedente, competizione),
      club, paese, competizione, girone, fonte,
      attendibilita: o.attendibilita,
      rif: o.rif,
    });
  };
  const daIncarico = (tipo: TipoCambio, data: DataIso, i: Incarico, precedente?: Ruolo) => {
    const persona = indice.personaPerId.get(i.personaId);
    if (!persona) return;
    aggiungi({
      tipo, data, precedente, persona, clubId: i.clubId, ruoloId: i.ruoloId, fonteId: i.fonteId,
      attendibilita: i.attendibilita, rif: { tipo: 'incarico', id: i.id },
    });
  };

  const accoppiate = new Set<string>();
  for (const nuovo of iniziate) {
    const lasciato = concluse
      .filter((v) => !accoppiate.has(v.id) && v.personaId === nuovo.personaId && v.clubId === nuovo.clubId &&
        v.ruoloId !== nuovo.ruoloId && distanzaGiorni(v.fine!, nuovo.inizio!) <= GIORNI_CAMBIO_RUOLO)
      .sort((a, b) => distanzaGiorni(a.fine!, nuovo.inizio!) - distanzaGiorni(b.fine!, nuovo.inizio!))[0];
    if (lasciato) {
      accoppiate.add(lasciato.id);
      daIncarico('cambio-ruolo', nuovo.inizio!, nuovo, indice.ruoloPerId.get(lasciato.ruoloId));
    } else {
      daIncarico('nuovo-incarico', nuovo.inizio!, nuovo);
    }
  }
  for (const v of concluse) if (!accoppiate.has(v.id)) daIncarico('uscita', v.fine!, v);

  for (const v of indice.vacanti) {
    // Se il ruolo ha un titolare vince il nome, come nell'Organigramma.
    const coperto = indice.incarichi.some((i) =>
      i.clubId === v.clubId && i.ruoloId === v.ruoloId && inCorso(i, indice.stagione));
    const data = dataVacante(v, indice.incarichi, oggi);
    if (v.stagione !== indice.stagione || coperto || !passata(data)) continue;
    aggiungi({
      tipo: 'ruolo-vacante', data, clubId: v.clubId, ruoloId: v.ruoloId,
      fonteId: v.fonteId, rif: { tipo: 'vacante', id: v.id },
    });
  }

  // A parità di giorno: club, poi prima ciò che ne consegue (vacante, nuovo) e dopo l'uscita.
  const peso: Record<TipoCambio, number> = { 'ruolo-vacante': 0, 'nuovo-incarico': 1, 'cambio-ruolo': 2, uscita: 3 };
  return cambi.sort((a, b) =>
    b.data.localeCompare(a.data) || a.club.nome.localeCompare(b.club.nome, 'it') ||
    peso[a.tipo] - peso[b.tipo] || a.id.localeCompare(b.id));
}

/** Se viene da `dal` o da un'uscita può essere futura (il chiamante la scarta); la verifica non va oltre `oggi`. */
function dataVacante(v: RuoloVacante, incarichi: Incarico[], oggi: DataIso): DataIso {
  if (v.dal) return v.dal;
  const uscite = incarichi
    .filter((i) => i.fine && i.clubId === v.clubId && i.ruoloId === v.ruoloId)
    .map((i) => giorno(i.fine!))
    .sort();
  const verifica = giorno(v.verificatoIl);
  return uscite[uscite.length - 1] ?? (verifica < giorno(oggi) ? verifica : giorno(oggi));
}

/** Il filtro Ruolo trova un cambio di ruolo sia con il ruolo nuovo sia con quello lasciato. */
export function filtraCambi(cambi: Cambio[], f: FiltriNovita = {}): Cambio[] {
  return cambi.filter((c) =>
    (!f.paeseId || c.paese.id === f.paeseId) &&
    (!f.competizioneId || c.competizione.id === f.competizioneId) &&
    (!f.gironeId || c.girone?.id === f.gironeId) &&
    (!f.ruoloId || c.ruoloId === f.ruoloId || c.ruoloPrecedenteId === f.ruoloId));
}

/** Conteggi per tipo negli ultimi 7 giorni (IPOTESI: segue gli stessi filtri dell'elenco). */
export function riepiloga(cambi: Cambio[], oggi: DataIso): RiepilogoSettimana {
  const al = giorno(oggi);
  const dal = spostaGiorni(al, -6);
  const settimana = cambi.filter((c) => c.data >= dal && c.data <= al);
  const perTipo = Object.fromEntries(
    TIPI_CAMBIO.map((t) => [t, settimana.filter((c) => c.tipo === t).length]),
  ) as Record<TipoCambio, number>;
  return { dal, al, totale: settimana.length, perTipo };
}

/** Solo nel filtro: senza competizione scelta il nome del ruolo si confonde con quello della squadra principale. */
const NOMI_NEL_FILTRO: Record<string, string> = {
  'allenatore-altra-squadra-giovanile': 'Allenatore altre squadre giovanili',
};

export function opzioniFiltri(indice: Indice, f: FiltriNovita = {}): OpzioniNovita {
  const paesi = indice.paesi
    .filter((p) => indice.competizioni.some((c) => c.paeseId === p.id))
    .sort((a, b) => a.ordine - b.ordine);
  const ordinePaese = (id: string) => paesi.findIndex((p) => p.id === id);
  const competizioni = indice.competizioni
    .filter((c) => !f.paeseId || c.paeseId === f.paeseId)
    .sort((a, b) => ordinePaese(a.paeseId) - ordinePaese(b.paeseId) || a.livello - b.livello);
  const scelta = competizioni.find((c) => c.id === f.competizioneId);
  const ruoli = scelta
    ? ruoliPer(indice.ruoli, scelta.id)
    : [...indice.ruoli].sort((a, b) => AREE.indexOf(a.area) - AREE.indexOf(b.area) || a.ordine - b.ordine);
  const nomi = ruoli.map((r) => NOMI_NEL_FILTRO[r.id] ?? nomeRuolo(r, scelta));
  const voce = (x: OpzioneFiltro) => ({ id: x.id, nome: x.nome });
  return {
    paesi: paesi.map(voce),
    competizioni: competizioni.map(voce),
    gironi: (scelta?.gironi ?? []).filter((g) => g.incluso).map(voce),
    // "Scouting" c'è in tutte e due le aree: i nomi doppi dicono di quale si tratta.
    ruoli: ruoli.map((r, i) => ({
      id: r.id,
      nome: nomi.indexOf(nomi[i]) === nomi.lastIndexOf(nomi[i]) ? nomi[i] : `${nomi[i]} (${ETICHETTA_AREA[r.area].toLowerCase()})`,
    })),
  };
}
