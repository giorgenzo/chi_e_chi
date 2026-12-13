/**
 * Storico degli incarichi (dal 2016-17) e carriere da calciatore (dal 1995-96), F5b.
 * Prima le 6 trame del piano, scritte a mano; poi le carriere a caso per tutti gli altri.
 * Lo storico finisce sempre prima del primo incarico della stagione corrente (o di quello concluso),
 * e le carriere prima dello storico: nessuna persona è in due posti insieme.
 */
import type { TrameDemo } from '../../src/data/formatoFile.ts';
import type { Attendibilita, Persona, Stagione } from '../../src/domain/types.ts';
import { stagioneSuccessiva } from '../../src/domain/stagioni.ts';
import { creaCasuale } from './casuale.ts';
import { clubDellaCompetizione, idIncarico, titolari, type Contesto } from './contesto.ts';
import { testatePer } from './nomi.ts';

/** Primo anno dello Storico degli incarichi (2016-17) e delle carriere da calciatore (1995-96). */
export const ANNO_STORICO = 2016;
export const ANNO_CARRIERE = 1995;

const stagioneDi = (anno: number): Stagione => `${anno}-${String((anno + 1) % 100).padStart(2, '0')}`;
const annoDi = (s: Stagione) => Number(s.slice(0, 4));

/** Ruoli che si possono avere avuto prima, per ruolo di oggi (ripetuti = più probabili). */
const RUOLI_PASSATI: Record<string, string[]> = {
  presidente: ['presidente'],
  'co-presidente': [],
  patron: [],
  'direttore-generale': ['direttore-generale', 'direttore-sportivo'],
  'amministratore-delegato': ['amministratore-delegato', 'direttore-generale'],
  'direttore-operativo': ['direttore-operativo'],
  'direttore-sportivo': ['direttore-sportivo', 'direttore-sportivo', 'scouting-prima-squadra', 'responsabile-settore-giovanile'],
  'scouting-prima-squadra': ['scouting-prima-squadra', 'scouting-settore-giovanile'],
  allenatore: ['allenatore', 'allenatore', 'allenatore-giovanile'],
  'responsabile-settore-giovanile': ['responsabile-settore-giovanile', 'coordinatore-settore-giovanile', 'allenatore-giovanile'],
  'coordinatore-settore-giovanile': ['coordinatore-settore-giovanile', 'allenatore-altra-squadra-giovanile'],
  'capo-scouting': ['capo-scouting', 'scouting-settore-giovanile'],
  'scouting-settore-giovanile': ['scouting-settore-giovanile'],
  'allenatore-giovanile': ['allenatore-giovanile', 'allenatore-altra-squadra-giovanile'],
  'allenatore-altra-squadra-giovanile': ['allenatore-altra-squadra-giovanile'],
};

/** Per ruolo di oggi: [quota con uno Storico, quota con una carriera da calciatore]. */
const QUOTE: Record<string, [number, number]> = {
  presidente: [0.2, 0.05],
  'co-presidente': [0, 0.05],
  patron: [0, 0],
  'direttore-generale': [0.7, 0.3],
  'amministratore-delegato': [0.3, 0.05],
  'direttore-operativo': [0.4, 0.1],
  'direttore-sportivo': [0.9, 0.75],
  'scouting-prima-squadra': [0.6, 0.5],
  allenatore: [0.9, 0.8],
  'responsabile-settore-giovanile': [0.75, 0.55],
  'coordinatore-settore-giovanile': [0.6, 0.55],
  'capo-scouting': [0.7, 0.55],
  'scouting-settore-giovanile': [0.55, 0.45],
  'allenatore-giovanile': [0.7, 0.8],
  'allenatore-altra-squadra-giovanile': [0.5, 0.7],
};

export function aggiungiStorico(
  ctx: Contesto,
  seme: number,
  o: {
    /** Il DS italiano arrivato in Svizzera (lo crea cambi.ts). */
    dsItaliano: string;
    /** Persone con un cambio recente: le trame non le usano. */
    cambiati: Set<string>;
    /** Chi aveva lasciato il ruolo prima dei cambi (F3b): resta senza Storico a caso. */
    exPrecedenti: Set<string>;
  },
): TrameDemo {
  const rs = creaCasuale((seme ^ 0xc2b2ae35) >>> 0);
  const rn = creaCasuale((seme ^ 0x7f4a7c15) >>> 0);
  const { incarichi, carriere, persone } = ctx;

  const competizioneDi = (clubId: string) => {
    const p = ctx.partecipazioni.find((x) => x.clubId === clubId);
    return p && ctx.struttura.competizioni.find((c) => c.id === p.competizioneId);
  };

  // --- Fonti e righe ---
  const archivio = (clubId: string): string => {
    const id = `f-arch-${clubId}`;
    if (!ctx.fonti.some((f) => f.id === id)) {
      const testata = rs.scegli(testatePer(ctx.club.find((c) => c.id === clubId)?.paeseId ?? 'it'));
      ctx.fonti.push({ id, nome: testata, tipo: 'articolo', indirizzo: `${testata.toLowerCase().replace(/[^a-z]+/g, '-')}.example/archivio/${clubId}` });
    }
    return id;
  };
  const prova = (clubId: string): { fonteId: string; attendibilita: Attendibilita; verificatoGiorniFa: number } => {
    const media = rs.numero() < 0.25;
    return {
      fonteId: media ? archivio(clubId) : ctx.fonteUfficiale(clubId),
      attendibilita: media ? 'media' : 'alta',
      verificatoGiorniFa: rs.intero(1, 90),
    };
  };
  const passato = (personaId: string, clubId: string, ruoloId: string, dalla: Stagione, alla: Stagione) => {
    incarichi.push({ id: idIncarico(incarichi), personaId, clubId, ruoloId, dalla, alla, ...prova(clubId) });
  };
  const giocato = (personaId: string, clubId: string, dalla: Stagione, alla: Stagione) => {
    carriere.push({ id: `car-${String(carriere.length + 1).padStart(4, '0')}`, personaId, clubId, dalla, alla, ...prova(clubId) });
  };

  // --- Le trame ---
  const presi = new Set<string>();
  const clubPresi = new Set<string>();
  const senzaStorico = new Set<string>(o.exPrecedenti);

  /** Chi è in carica oggi in un ruolo, in un club e con una persona non ancora usati da una trama. */
  const inCarica = (competizioni: string[], ruoloId: string, adatto: (clubId: string) => boolean = () => true) => {
    for (const competizioneId of competizioni) {
      for (const clubId of rs.mescola(clubDellaCompetizione(ctx, competizioneId))) {
        if (clubPresi.has(clubId) || !adatto(clubId)) continue;
        const i = titolari(ctx, clubId, ruoloId).find((x) =>
          x.attendibilita !== 'fonti-discordanti' && !presi.has(x.personaId) && !o.cambiati.has(x.personaId));
        if (i) {
          presi.add(i.personaId);
          clubPresi.add(clubId);
          return { personaId: i.personaId, clubId };
        }
      }
    }
    throw new Error(`Trame: nessun "${ruoloId}" disponibile in ${competizioni.join(', ')}`);
  };
  const nuova = (paeseId: string): string => {
    const p = ctx.nuovaPersona(paeseId, rn);
    presi.add(p.id);
    return p.id;
  };

  // 1. Ex compagni di squadra, oggi DS e allenatore dello stesso club.
  const ds1 = inCarica(['serie-a', 'serie-d'], 'direttore-sportivo', (c) =>
    titolari(ctx, c, 'allenatore').some((x) =>
      x.attendibilita !== 'fonti-discordanti' && !o.cambiati.has(x.personaId)));
  const all1 = titolari(ctx, ds1.clubId, 'allenatore').find((x) => !o.cambiati.has(x.personaId))!;
  presi.add(all1.personaId);
  giocato(ds1.personaId, 'novara', '2003-04', '2006-07');
  giocato(all1.personaId, 'novara', '2005-06', '2008-09');

  // 2. Catena A-B-C: A e B insieme, B e C insieme, A e C mai.
  const a = inCarica(['serie-a'], 'direttore-sportivo').personaId;
  const b = inCarica(['serie-d', 'serie-a'], 'allenatore-giovanile').personaId;
  const c = inCarica(['serie-d'], 'allenatore').personaId;
  passato(a, 'trento', 'direttore-sportivo', '2018-19', '2018-19');
  passato(b, 'trento', 'allenatore', '2018-19', '2018-19');
  passato(b, 'vicenza', 'allenatore', '2020-21', '2020-21');
  passato(c, 'vicenza', 'allenatore-giovanile', '2020-21', '2020-21');

  // 3. Due omonimi: stesso nome, due Persone, mai nello stesso posto.
  const primo = inCarica(['serie-d'], 'allenatore').personaId;
  const clubScout = inCarica(['serie-a'], 'scouting-settore-giovanile').clubId;
  const originale = persone.find((x) => x.id === primo)!;
  const omonimo: Persona = {
    id: `p-${String(persone.length + 1).padStart(4, '0')}`, nome: originale.nome, cognome: originale.cognome,
  };
  persone.push(omonimo);
  presi.add(omonimo.id);
  incarichi.push({
    id: idIncarico(incarichi), personaId: omonimo.id, clubId: clubScout, ruoloId: 'scouting-settore-giovanile',
    dalla: ctx.stagione, ...prova(clubScout),
  });
  passato(omonimo.id, 'piacenza', 'scouting-settore-giovanile', '2019-20', '2021-22');
  giocato(omonimo.id, 'triestina', '2006-07', '2009-10');

  // 4. Il DS italiano in Svizzera, ex compagno di un allenatore di Serie A o D; un allenatore U21 passato dall'Italia.
  presi.add(o.dsItaliano);
  const compagno = inCarica(['serie-a', 'serie-d'], 'allenatore').personaId;
  const u21 = inCarica(['super-league'], 'allenatore-giovanile').personaId;
  giocato(o.dsItaliano, 'brescia', '2004-05', '2007-08');
  giocato(compagno, 'brescia', '2005-06', '2008-09');
  giocato(u21, 'piacenza', '2011-12', '2013-14');
  passato(o.dsItaliano, 'perugia', 'scouting-prima-squadra', '2018-19', '2019-20');
  passato(o.dsItaliano, 'pro-vercelli', 'direttore-sportivo', '2020-21', stagioneDi(annoDi(ctx.stagione) - 1));

  // 5. Oggi libero: ultimo incarico nel 2024-25.
  const libero = nuova('it');
  passato(libero, 'modena', 'allenatore-giovanile', '2021-22', '2022-23');
  passato(libero, 'trento', 'allenatore', '2023-24', '2024-25');
  giocato(libero, 'reggiana', '2002-03', '2011-12');

  // 6. Cambio di ruolo nello stesso club, nello Storico.
  const cambioRuolo = inCarica(['serie-d'], 'allenatore').personaId;
  passato(cambioRuolo, 'casale', 'allenatore-giovanile', '2018-19', '2019-20');
  passato(cambioRuolo, 'casale', 'allenatore', '2020-21', '2021-22');

  for (const id of [a, b, c, primo, omonimo.id, o.dsItaliano, libero, cambioRuolo]) senzaStorico.add(id);
  const senzaCarriera = new Set([ds1.personaId, all1.personaId, a, b, c, primo, omonimo.id, o.dsItaliano, compagno, u21, libero]);

  // --- Storico e carriere a caso ---

  /** Ruoli singoli già occupati in una stagione, per non mettere due persone nello stesso posto. */
  const singoli = new Set(ctx.struttura.ruoli.filter((r) => !r.multiplo).map((r) => r.id));
  const occupati = new Set<string>();
  const stagioniDi = (dalla: Stagione, alla: Stagione) => {
    const tutte: Stagione[] = [];
    for (let s = dalla; s <= alla; s = stagioneSuccessiva(s)) tutte.push(s);
    return tutte;
  };
  const chiavi = (clubId: string, ruoloId: string, dalla: Stagione, alla: Stagione) =>
    stagioniDi(dalla, alla).map((s) => `${clubId}|${ruoloId}|${s}`);
  for (const i of incarichi) for (const k of chiavi(i.clubId, i.ruoloId, i.dalla, i.alla ?? ctx.stagione)) occupati.add(k);

  /** I club in cui può essere stata una persona che oggi sta in `clubId`: la sua Competizione e i club solo storici. */
  const soloStorici = ctx.club.filter((x) => !ctx.partecipazioni.some((p) => p.clubId === x.id));
  const bacino = (clubId: string): string[] => {
    const competizione = competizioneDi(clubId)!;
    const stessoPaese = ctx.struttura.competizioni.filter((x) => x.paeseId === competizione.paeseId);
    const scelta = stessoPaese.length > 1 && rs.numero() < 0.15 ? rs.scegli(stessoPaese) : competizione;
    return [
      ...clubDellaCompetizione(ctx, scelta.id),
      ...soloStorici.filter((x) => x.paeseId === competizione.paeseId).map((x) => x.id),
    ];
  };

  // Gli incarichi di oggi (o conclusi nella stagione): il punto da cui si risale.
  const diOggi = new Map<string, { clubId: string; ruoloId: string }>();
  for (const i of incarichi) {
    if ((i.alla ?? ctx.stagione) !== ctx.stagione) continue;
    if (!diOggi.has(i.personaId) || !i.fine) diOggi.set(i.personaId, { clubId: i.clubId, ruoloId: i.ruoloId });
  }
  const primaStagione = (personaId: string) =>
    incarichi.filter((i) => i.personaId === personaId).map((i) => i.dalla).sort()[0];

  for (const [personaId, oggi] of diOggi) {
    const [quotaStorico] = QUOTE[oggi.ruoloId] ?? [0, 0];
    const ruoli = RUOLI_PASSATI[oggi.ruoloId] ?? [];
    if (senzaStorico.has(personaId) || ruoli.length === 0 || rs.numero() >= quotaStorico) continue;
    let anno = annoDi(primaStagione(personaId)) - 1;
    for (let tappe = rs.intero(1, 4); tappe > 0 && anno >= ANNO_STORICO; tappe--) {
      if (rs.numero() < 0.2) anno--; // un anno senza incarico
      if (anno < ANNO_STORICO) break;
      const da = Math.max(ANNO_STORICO, anno - rs.intero(0, 2));
      const ruoloId = rs.scegli(ruoli);
      for (let tentativo = 0; tentativo < 6; tentativo++) {
        const clubId = rs.scegli(bacino(oggi.clubId));
        const posti = chiavi(clubId, ruoloId, stagioneDi(da), stagioneDi(anno));
        if (singoli.has(ruoloId) && posti.some((k) => occupati.has(k))) continue;
        posti.forEach((k) => occupati.add(k));
        passato(personaId, clubId, ruoloId, stagioneDi(da), stagioneDi(anno));
        break;
      }
      anno = da - 1;
    }
  }

  for (const [personaId, oggi] of diOggi) {
    const [, quotaCarriera] = QUOTE[oggi.ruoloId] ?? [0, 0];
    if (senzaCarriera.has(personaId) || rs.numero() >= quotaCarriera) continue;
    let anno = Math.min(annoDi(primaStagione(personaId)) - 1, rs.intero(2001, 2019));
    let ultimoClub = '';
    for (let tappe = rs.intero(1, 4); tappe > 0 && anno >= ANNO_CARRIERE; tappe--) {
      const da = Math.max(ANNO_CARRIERE, anno - rs.intero(0, 3));
      const clubId = rs.scegli(bacino(oggi.clubId).filter((x) => x !== ultimoClub));
      giocato(personaId, clubId, stagioneDi(da), stagioneDi(anno));
      ultimoClub = clubId;
      anno = da - 1;
    }
  }

  return {
    exCompagni: [ds1.personaId, all1.personaId],
    catena: [a, b, c],
    omonimi: [primo, omonimo.id],
    dsItaliano: o.dsItaliano,
    allenatoreCompagno: compagno,
    allenatoreU21: u21,
    libero,
    cambioRuolo,
  };
}
