/**
 * Cambi recenti per Novità (F5b). Non si salvano come «cambi»: si scrivono nei dati da cui l'app li ricava
 * (incarichi con `inizio` o `fine`, ruoli vacanti con `dal`), tutti nelle 4 settimane prima della data di
 * riferimento. Le date sono «N giorni prima»: rilanciando classifica e generatore la settimana non resta vuota.
 *
 * I casi di F3b-F3e restano: ogni cambio tocca un club diverso, fuori da quelli di quei casi.
 */
import { inStagione, stagionePrecedente } from '../../src/domain/stagioni.ts';
import type { IncaricoNelFile } from '../../src/data/formatoFile.ts';
import { creaCasuale } from './casuale.ts';
import { clubDellaCompetizione, idIncarico, idVacante, notaVacante, piuGiorni, titolari, type Contesto } from './contesto.ts';

/** `giorni`, `esce`, `entra`: giorni prima della data di riferimento. */
export type Operazione = { competizione: string } & (
  /** Chi è in carica lascia e arriva un altro: un'uscita e un nuovo incarico. */
  | { tipo: 'sostituzione'; ruolo: string; esce: number; entra: number; italianoAllEstero?: boolean }
  /** Chi è in carica risulta arrivato da poco: un nuovo incarico. */
  | { tipo: 'arrivo'; ruolo: string; giorni: number }
  /** Ruolo senza titolare: chi lo aveva lascia e il ruolo è Vacante (uscita e vacante, stesso giorno). */
  | { tipo: 'addio'; ruolo: string; giorni: number }
  /** Ruolo senza titolare: chi lo aveva lascia, senza altre notizie. */
  | { tipo: 'uscita'; ruolo: string; giorni: number }
  /** Chi è in carica in `a` fino a ieri aveva il ruolo `da`, rimasto senza titolare: un cambio di ruolo. */
  | { tipo: 'cambio-ruolo'; da: string; a: string; giorni: number }
);

/** Scritti a mano: 28 cambi, 11 negli ultimi 7 giorni. */
export const CAMBI_RECENTI: Operazione[] = [
  { tipo: 'cambio-ruolo', competizione: 'serie-a', da: 'coordinatore-settore-giovanile', a: 'responsabile-settore-giovanile', giorni: 0 },
  { tipo: 'arrivo', competizione: 'super-league', ruolo: 'allenatore-giovanile', giorni: 1 },
  { tipo: 'sostituzione', competizione: 'serie-d', ruolo: 'direttore-sportivo', esce: 4, entra: 1 },
  { tipo: 'sostituzione', competizione: 'serie-d', ruolo: 'allenatore', esce: 6, entra: 2 },
  { tipo: 'addio', competizione: 'serie-d', ruolo: 'direttore-sportivo', giorni: 2 },
  { tipo: 'sostituzione', competizione: 'serie-a', ruolo: 'allenatore', esce: 5, entra: 3 },
  { tipo: 'arrivo', competizione: 'serie-a', ruolo: 'direttore-sportivo', giorni: 4 },
  { tipo: 'arrivo', competizione: 'super-league', ruolo: 'scouting-prima-squadra', giorni: 8 },
  { tipo: 'addio', competizione: 'serie-a', ruolo: 'amministratore-delegato', giorni: 9 },
  { tipo: 'sostituzione', competizione: 'super-league', ruolo: 'direttore-sportivo', esce: 12, entra: 10, italianoAllEstero: true },
  { tipo: 'uscita', competizione: 'serie-d', ruolo: 'responsabile-settore-giovanile', giorni: 11 },
  { tipo: 'cambio-ruolo', competizione: 'serie-d', da: 'allenatore-giovanile', a: 'allenatore', giorni: 13 },
  { tipo: 'addio', competizione: 'super-league', ruolo: 'direttore-generale', giorni: 15 },
  { tipo: 'sostituzione', competizione: 'serie-a', ruolo: 'direttore-sportivo', esce: 18, entra: 16 },
  { tipo: 'arrivo', competizione: 'serie-d', ruolo: 'presidente', giorni: 21 },
  { tipo: 'sostituzione', competizione: 'serie-d', ruolo: 'allenatore', esce: 22, entra: 19 },
  { tipo: 'uscita', competizione: 'serie-a', ruolo: 'scouting-prima-squadra', giorni: 23 },
  { tipo: 'cambio-ruolo', competizione: 'super-league', da: 'coordinatore-settore-giovanile', a: 'responsabile-settore-giovanile', giorni: 24 },
  { tipo: 'arrivo', competizione: 'serie-a', ruolo: 'allenatore-giovanile', giorni: 26 },
];

/** Club che i test e i casi delle versioni precedenti usano così come sono. */
const CLUB_RISERVATI = ['atalanta', 'biellese', 'lugano', 'napoli', 'bologna'];

export interface EsitoCambi {
  /** Il DS italiano arrivato in Svizzera (trama 4). */
  dsItaliano: string;
  /** Persone con un cambio recente. */
  persone: Set<string>;
}

export function aggiungiCambi(ctx: Contesto, seme: number, elenco: Operazione[] = CAMBI_RECENTI): EsitoCambi {
  const rv = creaCasuale((seme ^ 0x27d4eb2f) >>> 0);
  const rn = creaCasuale((seme ^ 0x165667b1) >>> 0);
  const { stagione, incarichi } = ctx;
  const giorno = (fa: number) => piuGiorni(ctx.dataRiferimento, -fa);
  const usati = new Set<string>([
    ...CLUB_RISERVATI,
    ...incarichi.filter((i) => i.fine).map((i) => i.clubId),
    ...ctx.vacanti.map((v) => v.clubId),
  ]);
  const persone = new Set<string>();
  let dsItaliano = '';

  /** Nessun dato nel ruolo, né oggi né concluso nella stagione. */
  const vuoto = (clubId: string, ruoloId: string) =>
    !incarichi.some((i) => i.clubId === clubId && i.ruoloId === ruoloId && inStagione(stagione, i.dalla, i.alla)) &&
    !ctx.vacanti.some((v) => v.clubId === clubId && v.ruoloId === ruoloId);
  /** I titolari a cui si può dare una data: nessun ex nel ruolo, niente Fonti discordanti, nessuna data già scritta. */
  const stabili = (clubId: string, ruoloId: string): IncaricoNelFile[] => {
    if (incarichi.some((i) => i.clubId === clubId && i.ruoloId === ruoloId && i.fine)) return [];
    const oggi = titolari(ctx, clubId, ruoloId);
    if (oggi.some((i) => i.attendibilita === 'fonti-discordanti')) return [];
    return oggi.filter((i) => !i.inizio);
  };

  for (const op of elenco) {
    const competizione = ctx.struttura.competizioni.find((c) => c.id === op.competizione);
    if (!competizione) throw new Error(`Cambio: competizione "${op.competizione}" inesistente`);
    const adatto = (clubId: string) => {
      switch (op.tipo) {
        case 'sostituzione': return stabili(clubId, op.ruolo).length === 1;
        case 'arrivo': return stabili(clubId, op.ruolo).length > 0;
        case 'addio':
        case 'uscita': return vuoto(clubId, op.ruolo);
        case 'cambio-ruolo': return stabili(clubId, op.a).length === 1 && vuoto(clubId, op.da);
      }
    };
    const clubId = rv.mescola(clubDellaCompetizione(ctx, op.competizione)).find((c) => !usati.has(c) && adatto(c));
    if (!clubId) throw new Error(`Cambio "${op.tipo}" in ${op.competizione}: nessun club adatto`);
    usati.add(clubId);

    /** Il titolare in carica risulta arrivato `fa` giorni prima. */
    const arriva = (i: IncaricoNelFile, fa: number) => {
      i.dalla = stagione;
      i.inizio = giorno(fa);
      i.fonteId = ctx.comunicato(clubId);
      i.attendibilita = 'alta';
      i.verificatoGiorniFa = rv.intero(0, fa);
      persone.add(i.personaId);
    };
    /** Un incarico concluso `fa` giorni prima, con il comunicato della società. */
    const concluso = (personaId: string, ruoloId: string, fa: number) => {
      incarichi.push({
        id: idIncarico(incarichi), personaId, clubId, ruoloId,
        dalla: stagionePrecedente(stagione), alla: stagione, fine: giorno(fa),
        fonteId: ctx.comunicato(clubId), verificatoGiorniFa: rv.intero(0, fa), attendibilita: 'alta',
      });
      persone.add(personaId);
    };

    if (op.tipo === 'arrivo') {
      arriva(rv.scegli(stabili(clubId, op.ruolo)), op.giorni);
    } else if (op.tipo === 'addio' || op.tipo === 'uscita') {
      concluso(ctx.nuovaPersona(competizione.paeseId, rn).id, op.ruolo, op.giorni);
      if (op.tipo === 'addio') {
        ctx.vacanti.push({
          id: idVacante(ctx.vacanti), clubId, ruoloId: op.ruolo, stagione, dal: giorno(op.giorni),
          fonteId: ctx.comunicato(clubId), verificatoGiorniFa: rv.intero(0, op.giorni), nota: notaVacante(op.ruolo),
        });
      }
    } else if (op.tipo === 'cambio-ruolo') {
      const attuale = stabili(clubId, op.a)[0];
      arriva(attuale, op.giorni);
      concluso(attuale.personaId, op.da, op.giorni + 1);
    } else {
      const vecchio = stabili(clubId, op.ruolo)[0];
      vecchio.alla = stagione;
      vecchio.fine = giorno(op.esce);
      vecchio.fonteId = ctx.comunicato(clubId);
      vecchio.attendibilita = 'alta';
      vecchio.verificatoGiorniFa = rv.intero(0, op.esce);
      persone.add(vecchio.personaId);
      const nuovo = ctx.nuovaPersona(op.italianoAllEstero ? 'it' : competizione.paeseId, rn);
      if (op.italianoAllEstero) dsItaliano = nuovo.id;
      incarichi.push({
        id: idIncarico(incarichi), personaId: nuovo.id, clubId, ruoloId: op.ruolo,
        dalla: stagione, inizio: giorno(op.entra), fonteId: ctx.comunicato(clubId),
        verificatoGiorniFa: rv.intero(0, op.entra), attendibilita: 'alta',
      });
      persone.add(nuovo.id);
    }
  }
  return { dsItaliano, persone };
}
