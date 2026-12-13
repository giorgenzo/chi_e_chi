/**
 * Generatore dei dati INVENTATI della demo: persone, fonti, incarichi e ruoli vacanti.
 * Funzione pura e ripetibile: stesso ingresso e stesso seme → stessi dati.
 * Le percentuali di compilazione per competizione e ruolo sono un dato di ingresso
 * (scripts/obiettivi-compilazione.json), non stanno nel codice.
 * Le date esatte (inizio, fine, «dal» dei vacanti) si contano in giorni prima della data di riferimento.
 *
 * Nota: si esegue anche con `node` senza compilazione, quindi gli import hanno l'estensione .ts
 * e da src/ si importano solo tipi o file senza import di valori.
 */
import type { FileClub, FileGenerati, FileStruttura, IncaricoNelFile, VacanteNelFile } from '../../src/data/formatoFile.ts';
import type { Competizione, DataIso, Fonte, Persona, Ruolo, Stagione } from '../../src/domain/types.ts';
import { stagionePrecedente } from '../../src/domain/stagioni.ts';
import { aggiungiCambi } from './cambi.ts';
import { creaCasuale, type Casuale } from './casuale.ts';
import { giorniTra, idIncarico, idVacante, notaVacante, piuGiorni, type Contesto } from './contesto.ts';
import { elenchiPer, testatePer } from './nomi.ts';
import { aggiungiStorico } from './storico.ts';

/**
 * Incarichi conclusi nella stagione (decisione n. 34, F3b): chi ha lasciato un ruolo e da quando.
 * Due casi, che insieme fanno circa 1 club su 8:
 * - con sostituto: l'ex ha `fine`, chi è in carica ha `inizio` dopo di essa;
 * - senza sostituto: l'ex ha `fine` e il ruolo è Vacante (sono i Vacanti di `vacanti`, quelli dei ruoli indicati).
 */
export interface ObiettiviCessati {
  /** Quanti club hanno un ex titolare con un sostituto già in carica. */
  conSostituto: number;
  /** Ruoli in cui si generano gli ex titolari (id): Direttore sportivo e Allenatore prima squadra. */
  ruoli: string[];
  /** Quanti giorni prima della data di riferimento cade la `fine` dell'ex: [min, max], dentro la stagione. */
  fineGiorniFa: [number, number];
  /** Giorni tra la `fine` dell'ex e l'`inizio` del sostituto: [min, max]. */
  giorniAlSostituto: [number, number];
}

/**
 * Ruoli fuori organigramma (F3c): sono solo in alcuni club. Generati in un passaggio a parte,
 * con un casuale proprio derivato dal seme: non consumano numeri della sequenza principale, quindi i dati
 * degli altri ruoli restano identici a prima.
 */
export interface ObiettiviRuoliInPiu {
  /** Per competizione e per ruolo `fuoriStandard`: in quanti club c'è (conteggi, non quote). */
  club: Record<string, Record<string, number>>;
  /** Per competizione: ruoli che stanno nella riga del Presidente (id), uno per club, in club diversi. */
  accantoAlPresidente: Record<string, string[]>;
  /** Persone con la squadra giovanile seguita: i ruoli (id) e la quota delle loro persone. */
  squadraSeguita: { ruoli: string[]; quota: number };
  /** Ruolo degli allenatori delle altre squadre giovanili (id), ciascuno con la sua squadra. */
  allenatoriAltreSquadre: string;
  /** Per competizione: quanti allenatori [min, max] nei club che hanno il ruolo (al massimo le squadre disponibili). */
  allenatoriPerClub: Record<string, [number, number]>;
}

/**
 * Obiettivi di F3c. Stanno qui, e non in scripts/obiettivi-compilazione.json, perché in F3c non si tocca quel file;
 * `Obiettivi.ruoliInPiu` li sostituisce quando ci sarà. Serie A e Super League: DG in circa metà dei club, AD in circa 1 su 4,
 * Direttore operativo in 3 club in tutto, patron o co-presidente in 3 in tutto; Serie D girone A: pochi casi;
 * Coordinatore in circa 1 club su 4, Capo scouting in circa 1 su 5; allenatori delle altre squadre in circa 1 club su 3
 * di Serie A e Super League, uno solo in Serie D.
 */
export const OBIETTIVI_RUOLI_IN_PIU: ObiettiviRuoliInPiu = {
  club: {
    'serie-a': { 'direttore-generale': 10, 'amministratore-delegato': 5, 'direttore-operativo': 2, 'coordinatore-settore-giovanile': 5, 'capo-scouting': 4, 'allenatore-altra-squadra-giovanile': 7 },
    'serie-d': { 'direttore-generale': 4, 'amministratore-delegato': 0, 'direttore-operativo': 0, 'coordinatore-settore-giovanile': 4, 'capo-scouting': 3, 'allenatore-altra-squadra-giovanile': 1 },
    'super-league': { 'direttore-generale': 6, 'amministratore-delegato': 3, 'direttore-operativo': 1, 'coordinatore-settore-giovanile': 3, 'capo-scouting': 2, 'allenatore-altra-squadra-giovanile': 4 },
  },
  accantoAlPresidente: {
    'serie-a': ['co-presidente', 'patron'],
    'serie-d': ['co-presidente'],
    'super-league': ['co-presidente'],
  },
  squadraSeguita: { ruoli: ['scouting-settore-giovanile', 'capo-scouting'], quota: 0.5 },
  allenatoriAltreSquadre: 'allenatore-altra-squadra-giovanile',
  allenatoriPerClub: { 'serie-a': [2, 4], 'serie-d': [1, 2], 'super-league': [2, 4] },
};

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
  /** Quanti ruoli senza nome sono Vacante, in tutto (gli altri non compaiono nella scheda). */
  vacanti: number;
  /** Per competizione: giorni dalla verifica [min, max]. */
  giorniVerifica: Record<string, [number, number]>;
  /** Da quante stagioni al massimo dura un incarico attuale (0 = iniziato in questa stagione). */
  stagioniMassime: number;
  /** Ex titolari con data di fine (F3b). Assente = nessun incarico concluso. */
  cessati?: ObiettiviCessati;
  /** Ruoli fuori organigramma (F3c). Assente = `OBIETTIVI_RUOLI_IN_PIU`. */
  ruoliInPiu?: ObiettiviRuoliInPiu;
}

export interface IngressoGeneratore {
  struttura: FileStruttura;
  club: FileClub;
  obiettivi: Obiettivi;
  /** «Oggi» dei dati: la data dell'istantanea della classifica (vedi `dataDiRiferimento`). */
  dataRiferimento: DataIso;
  /** Vero: solo i dati di V1 e F3, senza cambi recenti, Storico, carriere e trame (F5b). Per i test. */
  senzaStorico?: boolean;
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

/** La data dell'istantanea più recente: la stessa regola di `dataRiferimento()` dell'app. */
export function dataDiRiferimento(classifiche: { attribuzione: { dataVersione: string } }[]): DataIso {
  const date = classifiche.map((c) => c.attribuzione.dataVersione.slice(0, 10)).sort();
  if (date.length === 0) throw new Error('Nessuna classifica: manca la data di riferimento dei dati (npm run classifica)');
  return date[date.length - 1];
}

export function genera(ingresso: IngressoGeneratore): FileGenerati {
  return generaConConteggi(ingresso).dati;
}

/** Come `genera`, più quanti nomi diversi estratti sono stati scartati perché nell'elenco di esclusione. */
export function generaConConteggi(ingresso: IngressoGeneratore): { dati: FileGenerati; scartatiPerEsclusione: number } {
  const { struttura, obiettivi, dataRiferimento } = ingresso;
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
    // I ruoli fuori organigramma (F3c) non hanno una quota di compilazione: li genera il passo 8.
    for (const ruolo of ruoliDi(struttura.ruoli, competizione.id).filter((r) => !r.fuoriStandard)) {
      const quota = quote[ruolo.id];
      if (quota === undefined) throw new Error(`Obiettivo mancante per "${competizione.id}" / "${ruolo.id}"`);
      const scelti = new Set(rnd.mescola(clubIds).slice(0, Math.round(quota * clubIds.length)));
      for (const clubId of clubIds) (scelti.has(clubId) ? compilati : vuoti).push({ clubId, competizione, ruolo });
    }
  }

  // 2. Casi particolari: pochi ruoli con Fonti discordanti (tra quelli con un nome)
  //    e pochi Vacanti (tra quelli senza nome). Solo ruoli singoli, non lo Scouting.
  const discordanti = new Set(rnd.mescola(compilati.filter((p) => !p.ruolo.multiplo)).slice(0, obiettivi.discordanti));
  // I Vacanti sono ruoli rimasti scoperti dopo l'uscita di qualcuno: si scelgono prima tra i ruoli
  // degli ex titolari (F3b). Il mescolamento è lo stesso di prima, quindi il resto dei dati non cambia.
  const ruoliCessati = new Set(obiettivi.cessati?.ruoli ?? []);
  const singoliVuoti = rnd.mescola(vuoti.filter((p) => !p.ruolo.multiplo));
  const daVacanti = [
    ...singoliVuoti.filter((p) => ruoliCessati.has(p.ruolo.id)),
    ...singoliVuoti.filter((p) => !ruoliCessati.has(p.ruolo.id)),
  ].slice(0, obiettivi.vacanti);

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
  const nuovaPersona = (paeseId: string, r: Casuale = rnd): Persona => {
    const { nomi, cognomi } = elenchiPer(paeseId);
    for (let tentativo = 0; tentativo < 5000; tentativo++) {
      const nome = r.scegli(nomi);
      const cognome = r.scegli(cognomi);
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
  const stagioneInizio = (r: Casuale = rnd): Stagione => {
    let s = stagione;
    for (let i = r.intero(0, obiettivi.stagioniMassime); i > 0; i--) s = stagionePrecedente(s);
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
        id: idIncarico(incarichi),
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

  // 6. Ruoli vacanti, ciascuno con il suo comunicato e la data da cui è scoperto (`dal`, da un casuale a parte).
  const rv = creaCasuale((seme ^ 0x52dce729) >>> 0);
  for (const posto of daVacanti) {
    vacanti.push({
      id: idVacante(vacanti),
      dal: piuGiorni(dataRiferimento, -rv.intero(30, 90)),
      clubId: posto.clubId,
      ruoloId: posto.ruolo.id,
      stagione,
      fonteId: nuovoComunicato(posto.clubId),
      verificatoGiorniFa: rnd.intero(1, 10),
      nota: notaVacante(posto.ruolo.id),
    });
  }

  // 7. Incarichi conclusi (F3b). Passaggio a parte, con un casuale proprio derivato dal seme:
  //    non consuma numeri della sequenza principale, quindi i dati dei passi 1-6 restano identici.
  if (obiettivi.cessati) {
    const c = obiettivi.cessati;
    const rc = creaCasuale((seme ^ 0x9e3779b9) >>> 0);
    const [fineMin, fineMax] = c.fineGiorniFa;
    const clubConEx = new Set<string>();

    /** L'ex titolare di un posto: ruolo in `stagione` fino al giorno `fine`, con il comunicato della società. */
    const aggiungiEx = (posto: Posto, fine: string) => {
      const persona = nuovaPersona(posto.competizione.paeseId, rc);
      incarichi.push({
        id: idIncarico(incarichi),
        personaId: persona.id,
        clubId: posto.clubId,
        ruoloId: posto.ruolo.id,
        dalla: stagioneInizio(rc),
        alla: stagione,
        fine,
        fonteId: nuovoComunicato(posto.clubId),
        verificatoGiorniFa: rc.intero(1, Math.max(1, giorniTra(fine, dataRiferimento))),
        attendibilita: 'alta',
      });
      clubConEx.add(posto.clubId);
    };
    const giornoDiFine = () => piuGiorni(dataRiferimento, rc.intero(0, fineMax - fineMin) - fineMax);

    // Senza sostituto: i Vacanti dei ruoli indicati. Il ruolo resta scoperto e ha la sua fonte.
    daVacanti.forEach((posto, i) => {
      if (!ruoliCessati.has(posto.ruolo.id)) return;
      const fine = giornoDiFine();
      aggiungiEx(posto, fine);
      vacanti[i].dal = fine;
      vacanti[i].verificatoGiorniFa = rc.intero(1, Math.min(10, Math.max(1, giorniTra(fine, dataRiferimento))));
    });

    // Con sostituto: un titolare già generato diventa chi è subentrato, l'ex viene aggiunto.
    const candidati = rc.mescola(compilati.filter((p) =>
      !p.ruolo.multiplo && ruoliCessati.has(p.ruolo.id) && !discordanti.has(p)));
    let fatti = 0;
    for (const posto of candidati) {
      if (fatti >= c.conSostituto) break;
      if (clubConEx.has(posto.clubId)) continue;
      const attuale = incarichi.find((i) => i.clubId === posto.clubId && i.ruoloId === posto.ruolo.id && !i.fine);
      if (!attuale) continue;
      const fine = giornoDiFine();
      const inizio = piuGiorni(fine, rc.intero(c.giorniAlSostituto[0], c.giorniAlSostituto[1]));
      aggiungiEx(posto, fine);
      attuale.dalla = stagione;
      attuale.inizio = inizio;
      // La verifica non può essere precedente all'inizio dell'incarico.
      attuale.verificatoGiorniFa = Math.max(1, Math.min(attuale.verificatoGiorniFa, giorniTra(inizio, dataRiferimento)));
      fatti++;
    }
  }

  // 8. Ruoli fuori organigramma (F3c): solo nei club che li hanno. Passaggio a parte, con un casuale proprio
  //    derivato dal seme: i passi 1-7 non cambiano. Gli id nuovi (persone, incarichi, fonti) si accodano.
  {
    const o = obiettivi.ruoliInPiu ?? OBIETTIVI_RUOLI_IN_PIU;
    const rp = creaCasuale((seme ^ 0x85ebca6b) >>> 0);
    const quotaMedia = obiettivi.quotaMedia;

    /** Un nuovo incarico attuale (persona inventata, fonte ufficiale o articolo) in un ruolo di un club. */
    const aggiungi = (competizione: Competizione, clubId: string, ruolo: Ruolo, qualifica?: string) => {
      const persona = nuovaPersona(competizione.paeseId, rp);
      const attendibilita = rp.numero() < quotaMedia ? 'media' : 'alta';
      const [min, max] = obiettivi.giorniVerifica[competizione.id] ?? [1, 30];
      const fonteId = attendibilita === 'alta'
        ? fonteUfficiale(clubId)
        : nuovoArticolo({ clubId, competizione, ruolo }, rp.scegli(testatePer(competizione.paeseId)));
      incarichi.push({
        id: idIncarico(incarichi),
        personaId: persona.id,
        clubId,
        ruoloId: ruolo.id,
        dalla: stagioneInizio(rp),
        fonteId,
        verificatoGiorniFa: rp.intero(min, max),
        attendibilita,
        ...(qualifica ? { qualifica } : {}),
      });
    };
    const ruoloPerId = (id: string): Ruolo => {
      const r = struttura.ruoli.find((x) => x.id === id);
      if (!r) throw new Error(`Ruolo "${id}" degli obiettivi F3c non presente in struttura.json`);
      return r;
    };

    for (const competizione of struttura.competizioni) {
      const clubIds = partecipazioni.filter((p) => p.competizioneId === competizione.id).map((p) => p.clubId).sort();
      if (clubIds.length === 0) continue;
      const squadre = competizione.squadreGiovanili ?? [competizione.squadraGiovanilePrincipale];
      const altre = squadre.filter((s) => s !== competizione.squadraGiovanilePrincipale);

      // Ruoli fuori organigramma: in tanti club quanti indicato (un nome ciascuno; gli allenatori delle altre squadre, più nomi).
      for (const [ruoloId, quanti] of Object.entries(o.club[competizione.id] ?? {})) {
        const ruolo = ruoloPerId(ruoloId);
        for (const clubId of rp.mescola(clubIds).slice(0, quanti)) {
          if (ruoloId !== o.allenatoriAltreSquadre) { aggiungi(competizione, clubId, ruolo); continue; }
          const [min, max] = o.allenatoriPerClub[competizione.id] ?? [1, 2];
          const quante = Math.min(rp.intero(min, max), altre.length);
          for (const squadra of rp.mescola(altre).slice(0, quante)) aggiungi(competizione, clubId, ruolo, squadra);
        }
      }

      // Patron e co-presidenti: in club che hanno già un Presidente.
      const conPresidente = rp.mescola(clubIds.filter((clubId) =>
        incarichi.some((i) => i.clubId === clubId && i.ruoloId === 'presidente' && !i.fine)));
      (o.accantoAlPresidente[competizione.id] ?? []).forEach((ruoloId, i) => {
        if (conPresidente[i]) aggiungi(competizione, conPresidente[i], ruoloPerId(ruoloId));
      });

      // Squadra seguita: circa metà delle persone dei ruoli indicati, nei club di questa competizione.
      for (const ruoloId of o.squadraSeguita.ruoli) {
        const persone = incarichi.filter((i) => i.ruoloId === ruoloId && !i.fine && !i.qualifica && clubIds.includes(i.clubId));
        for (const i of rp.mescola(persone).slice(0, Math.round(o.squadraSeguita.quota * persone.length))) {
          i.qualifica = rp.scegli(squadre);
        }
      }
    }
  }

  // 9. F5b: cambi recenti (per Novità), trame, Storico e carriere. Passaggi a parte, con casuali propri:
  //    le persone e i casi dei passi 1-8 restano; i cambi aggiungono solo date ad alcuni incarichi.
  const carriere: FileGenerati['carriere'] = [];
  let trame: FileGenerati['trame'];
  if (!ingresso.senzaStorico) {
    const ctx: Contesto = {
      struttura, club: ingresso.club.club, partecipazioni, stagione, dataRiferimento,
      persone, fonti, incarichi, vacanti, carriere,
      nuovaPersona, fonteUfficiale, comunicato: nuovoComunicato,
    };
    const exPrecedenti = new Set(incarichi.filter((i) => i.fine).map((i) => i.personaId));
    const cambi = aggiungiCambi(ctx, seme);
    trame = aggiungiStorico(ctx, seme, { dsItaliano: cambi.dsItaliano, cambiati: cambi.persone, exPrecedenti });
  }

  const dati: FileGenerati = {
    _nota: 'File generato da scripts/genera-dati.ts: non modificare a mano. Persone, fonti, incarichi e carriere sono INVENTATI.',
    seme,
    stagione,
    dataRiferimento,
    trame,
    persone,
    fonti,
    incarichi,
    vacanti,
    carriere,
  };
  return { dati, scartatiPerEsclusione: scartati.size };
}
