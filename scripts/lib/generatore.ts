/**
 * Generatore dei dati INVENTATI della demo: persone, fonti, incarichi e ruoli vacanti.
 * Funzione pura e ripetibile: stesso ingresso e stesso seme → stessi dati.
 * Le percentuali di compilazione per competizione e ruolo sono un dato di ingresso
 * (scripts/obiettivi-compilazione.json), non stanno nel codice.
 *
 * Nota: si esegue anche con `node` senza compilazione, quindi gli import hanno l'estensione .ts
 * e da src/ si importano solo tipi o file senza import di valori.
 */
import type { FileClub, FileGenerati, FileStruttura, IncaricoNelFile, VacanteNelFile } from '../../src/data/formatoFile.ts';
import type { Competizione, Fonte, Persona, Ruolo, Stagione } from '../../src/domain/types.ts';
import { stagionePrecedente } from '../../src/domain/stagioni.ts';
import { creaCasuale } from './casuale.ts';
import { elenchiPer, testatePer } from './nomi.ts';

/** Contenuto di scripts/obiettivi-compilazione.json. */
export interface Obiettivi {
  _nota?: string;
  seme: number;
  /** Per competizione e per ruolo: quota di club con almeno un nome nel ruolo (da 0 a 1). */
  compilazione: Record<string, Record<string, number>>;
  /** Per competizione: quante persone [min, max] ha un ruolo multiplo (Scouting) quando è compilato. */
  personePerRuoloMultiplo: Record<string, [number, number]>;
  /** Quota dei nomi con attendibilità Media (gli altri sono Alta). */
  quotaMedia: number;
  /** Quanti ruoli con Fonti discordanti, in tutto. */
  discordanti: number;
  /** Quanti ruoli senza nome sono Vacante, in tutto (gli altri restano Non trovato). */
  vacanti: number;
  /** Per competizione: giorni dalla verifica [min, max]. */
  giorniVerifica: Record<string, [number, number]>;
  /** Da quante stagioni al massimo dura un incarico attuale (0 = iniziato in questa stagione). */
  stagioniMassime: number;
}

export interface IngressoGeneratore {
  struttura: FileStruttura;
  club: FileClub;
  obiettivi: Obiettivi;
  /** Nomi completi da non generare mai (dirigenti e allenatori noti). Normalmente fuori dal repository. */
  escludiNomi?: string[];
  /** Per provare semi diversi; se assente vale quello degli obiettivi. */
  seme?: number;
}

interface Posto {
  clubId: string;
  competizione: Competizione;
  ruolo: Ruolo;
}

const normalizza = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const slug = (s: string) => normalizza(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const ruoliDi = (ruoli: Ruolo[], competizioneId: string) =>
  ruoli
    .filter((r) => !r.competizioni || r.competizioni.includes(competizioneId))
    .sort((a, b) => (a.area === b.area ? a.ordine - b.ordine : a.area === 'prima-squadra' ? -1 : 1));

export function genera(ingresso: IngressoGeneratore): FileGenerati {
  return generaConConteggi(ingresso).dati;
}

/** Come `genera`, più quanti nomi diversi estratti sono stati scartati perché nell'elenco di esclusione. */
export function generaConConteggi(ingresso: IngressoGeneratore): { dati: FileGenerati; scartatiPerEsclusione: number } {
  const { struttura, obiettivi } = ingresso;
  const seme = ingresso.seme ?? obiettivi.seme;
  const rnd = creaCasuale(seme);
  const stagione = struttura.stagioneCorrente;
  const partecipazioni = ingresso.club.partecipazioni.filter((p) => p.stagione === stagione);
  const nomeClub = new Map(ingresso.club.club.map((c) => [c.id, c.nome]));
  const esclusi = new Set((ingresso.escludiNomi ?? []).map(normalizza));
  const usati = new Set<string>();
  const scartati = new Set<string>();

  const persone: Persona[] = [];
  const fonti: Fonte[] = [];
  const incarichi: IncaricoNelFile[] = [];
  const vacanti: VacanteNelFile[] = [];

  // 1. Quali posti hanno un nome: per ogni competizione e ruolo, esattamente round(quota × club).
  const compilati: Posto[] = [];
  const vuoti: Posto[] = [];
  for (const competizione of struttura.competizioni) {
    const clubIds = partecipazioni.filter((p) => p.competizioneId === competizione.id).map((p) => p.clubId).sort();
    if (clubIds.length === 0) continue;
    const quote = obiettivi.compilazione[competizione.id];
    if (!quote) throw new Error(`Obiettivi di compilazione mancanti per la competizione "${competizione.id}"`);
    for (const ruolo of ruoliDi(struttura.ruoli, competizione.id)) {
      const quota = quote[ruolo.id];
      if (quota === undefined) throw new Error(`Obiettivo mancante per "${competizione.id}" / "${ruolo.id}"`);
      const scelti = new Set(rnd.mescola(clubIds).slice(0, Math.round(quota * clubIds.length)));
      for (const clubId of clubIds) (scelti.has(clubId) ? compilati : vuoti).push({ clubId, competizione, ruolo });
    }
  }

  // 2. Casi particolari: pochi ruoli con Fonti discordanti (tra quelli con un nome)
  //    e pochi Vacanti (tra quelli senza nome). Solo ruoli singoli, non lo Scouting.
  const discordanti = new Set(rnd.mescola(compilati.filter((p) => !p.ruolo.multiplo)).slice(0, obiettivi.discordanti));
  const daVacanti = rnd.mescola(vuoti.filter((p) => !p.ruolo.multiplo)).slice(0, obiettivi.vacanti);

  // 3. Fonti inventate (indirizzi .example: dominio riservato, non porta da nessuna parte).
  const fonteUfficiale = (clubId: string): string => {
    const id = `f-sito-${clubId}`;
    if (!fonti.some((f) => f.id === id)) {
      fonti.push({ id, nome: `Sito ufficiale ${nomeClub.get(clubId) ?? clubId}`, tipo: 'sito-ufficiale', indirizzo: `${clubId}.example/societa/organigramma` });
    }
    return id;
  };
  let nArticoli = 0;
  const nuovoArticolo = (posto: Posto, testata: string): string => {
    const id = `f-art-${String(++nArticoli).padStart(4, '0')}`;
    fonti.push({ id, nome: testata, tipo: 'articolo', indirizzo: `${slug(testata)}.example/${posto.clubId}/${slug(posto.ruolo.nome.replace('{squadraGiovanile}', 'giovanili'))}-${nArticoli}` });
    return id;
  };
  let nComunicati = 0;
  const nuovoComunicato = (clubId: string): string => {
    const id = `f-com-${String(++nComunicati).padStart(3, '0')}`;
    fonti.push({ id, nome: `Comunicato ufficiale ${nomeClub.get(clubId) ?? clubId}`, tipo: 'comunicato', indirizzo: `${clubId}.example/news/comunicato-${nComunicati}` });
    return id;
  };

  // 4. Persone inventate, nome completo mai ripetuto e mai nell'elenco di esclusione.
  const nuovaPersona = (paeseId: string): Persona => {
    const { nomi, cognomi } = elenchiPer(paeseId);
    for (let tentativo = 0; tentativo < 5000; tentativo++) {
      const nome = rnd.scegli(nomi);
      const cognome = rnd.scegli(cognomi);
      const chiave = normalizza(`${nome} ${cognome}`);
      // L'elenco può avere "Nome Cognome" o "Cognome Nome": si controllano entrambi gli ordini.
      if (esclusi.has(chiave) || esclusi.has(normalizza(`${cognome} ${nome}`))) { scartati.add(chiave); continue; }
      if (usati.has(chiave)) continue;
      usati.add(chiave);
      const persona = { id: `p-${String(persone.length + 1).padStart(4, '0')}`, nome, cognome };
      persone.push(persona);
      return persona;
    }
    throw new Error(`Nomi esauriti per il paese "${paeseId}": allungare gli elenchi in scripts/lib/nomi.ts`);
  };

  const giorni = (competizioneId: string) => {
    const [min, max] = obiettivi.giorniVerifica[competizioneId] ?? [1, 30];
    return rnd.intero(min, max);
  };
  const stagioneInizio = (): Stagione => {
    let s = stagione;
    for (let i = rnd.intero(0, obiettivi.stagioniMassime); i > 0; i--) s = stagionePrecedente(s);
    return s;
  };

  // 5. Incarichi dei posti con un nome.
  for (const posto of compilati) {
    const { competizione, ruolo, clubId } = posto;
    const discorde = discordanti.has(posto);
    const [min, max] = obiettivi.personePerRuoloMultiplo[competizione.id] ?? [1, 3];
    const quante = ruolo.multiplo ? rnd.intero(min, max) : discorde ? 2 : 1;
    const testate = rnd.mescola(testatePer(competizione.paeseId));
    for (let i = 0; i < quante; i++) {
      const persona = nuovaPersona(competizione.paeseId);
      const attendibilita = discorde ? 'fonti-discordanti' : rnd.numero() < obiettivi.quotaMedia ? 'media' : 'alta';
      const fonteId = attendibilita === 'alta' ? fonteUfficiale(clubId) : nuovoArticolo(posto, testate[i % testate.length]);
      incarichi.push({
        id: `inc-${String(incarichi.length + 1).padStart(4, '0')}`,
        personaId: persona.id,
        clubId,
        ruoloId: ruolo.id,
        dalla: discorde ? stagione : stagioneInizio(),
        fonteId,
        verificatoGiorniFa: giorni(competizione.id),
        attendibilita,
      });
    }
  }

  // 6. Ruoli vacanti, ciascuno con il suo comunicato.
  for (const posto of daVacanti) {
    vacanti.push({
      id: `vac-${String(vacanti.length + 1).padStart(2, '0')}`,
      clubId: posto.clubId,
      ruoloId: posto.ruolo.id,
      stagione,
      fonteId: nuovoComunicato(posto.clubId),
      verificatoGiorniFa: rnd.intero(1, 10),
      nota: posto.ruolo.id.startsWith('allenatore')
        ? 'Esonero, sostituto non ancora annunciato'
        : 'Dimissioni, nessun sostituto annunciato',
    });
  }

  const dati: FileGenerati = {
    _nota: 'File generato da scripts/genera-dati.ts: non modificare a mano. Persone, fonti e incarichi sono INVENTATI.',
    seme,
    stagione,
    persone,
    fonti,
    incarichi,
    vacanti,
    carriere: [],
  };
  return { dati, scartatiPerEsclusione: scartati.size };
}
