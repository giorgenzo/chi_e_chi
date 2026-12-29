import { describe, expect, it } from 'vitest';
import { componiDatiDemo } from '../../src/data/caricaDemo';
import { verificaCoerenza } from '../../src/data/coerenza';
import type { FileClassifica, FileClub, FileGenerati, FileStruttura } from '../../src/data/formatoFile';
import classificaA from '../../src/data/demo/classifiche/serie-a.json';
import classificaD from '../../src/data/demo/classifiche/serie-d-a.json';
import classificaSL from '../../src/data/demo/classifiche/super-league.json';
import club from '../../src/data/demo/club.json';
import generatiSuDisco from '../../src/data/demo/generati.json';
import struttura from '../../src/data/demo/struttura.json';
import obiettivi from '../obiettivi-compilazione.json';
import { inCorso, stagioneDellaData } from '../../src/domain/stagioni';
import { V03B } from '../genera-seed-sql';
import { creaCasuale } from './casuale';
import { CAMBI_RECENTI } from './cambi';
import { piuGiorni } from './contesto';
import {
  dataDiRiferimento, genera, OBIETTIVI_RUOLI_IN_PIU, type IngressoGeneratore, type Obiettivi, type ObiettiviRuoliInPiu,
} from './generatore';

const OBIETTIVI = obiettivi as unknown as Obiettivi;
/** Obiettivi F3c vuoti: il generatore si comporta come prima di F3c. */
const SENZA_RUOLI_IN_PIU: ObiettiviRuoliInPiu = {
  club: {}, accantoAlPresidente: {}, squadraSeguita: { ruoli: [], quota: 0 }, allenatoriAltreSquadre: '', allenatoriPerClub: {},
};

const CLASSIFICHE = [classificaA, classificaD, classificaSL] as unknown as FileClassifica[];
const RIF = dataDiRiferimento(CLASSIFICHE);
/** I casi di F3b sono di almeno 30 giorni fa; i cambi recenti per Novità (F5b) delle ultime 4 settimane. */
const LIMITE_RECENTI = piuGiorni((generatiSuDisco as FileGenerati).dataRiferimento!, -29);

const ingresso = (extra: Partial<IngressoGeneratore> = {}): IngressoGeneratore => ({
  struttura: struttura as FileStruttura,
  club: club as FileClub,
  obiettivi: OBIETTIVI,
  dataRiferimento: RIF,
  ...extra,
});


/** Si controlla con «oggi» alla data di riferimento dei dati: il risultato non dipende dal giorno in cui girano i test. */
const coerenza = (g: FileGenerati, c: FileClub = club as FileClub) =>
  verificaCoerenza(componiDatiDemo(
    { struttura: struttura as FileStruttura, club: c, classifiche: CLASSIFICHE, generati: g },
    new Date(`${g.dataRiferimento}T12:00:00Z`),
  ));

describe('generatore dei dati finti', () => {
  it('stesso seme → stessi dati', () => {
    expect(genera(ingresso())).toEqual(genera(ingresso()));
  });

  it('semi diversi → dati diversi', () => {
    expect(genera(ingresso({ seme: 1 }))).not.toEqual(genera(ingresso({ seme: 2 })));
  });

  it('il file generati.json è coerente e viene dal seme fisso', () => {
    const g = generatiSuDisco as FileGenerati;
    expect(g.seme).toBe(obiettivi.seme);
    expect(coerenza(g)).toEqual([]);
  });

  it('i dati generati sono coerenti sui 50 club anche con semi diversi', () => {
    expect((club as FileClub).partecipazioni).toHaveLength(50);
    for (const seme of [1, 2, 3]) expect(coerenza(genera(ingresso({ seme })))).toEqual([]);
  });

  it('per ogni competizione e ruolo, i club con un nome sono round(quota × club)', () => {
    const g = genera(ingresso());
    for (const [competizioneId, quote] of Object.entries(obiettivi.compilazione)) {
      const clubIds = club.partecipazioni.filter((p) => p.competizioneId === competizioneId).map((p) => p.clubId);
      for (const [ruoloId, quota] of Object.entries(quote)) {
        const conNome = new Set(g.incarichi.filter((i) => inCorso(i, g.stagione) && i.ruoloId === ruoloId && clubIds.includes(i.clubId)).map((i) => i.clubId));
        expect(conNome.size, `${competizioneId} / ${ruoloId}`).toBe(Math.round(quota * clubIds.length));
      }
    }
  });

  it('generati.json: compilazione entro ±5 punti dagli obiettivi, per competizione e ruolo', () => {
    const g = generatiSuDisco as FileGenerati;
    for (const [competizioneId, quote] of Object.entries(obiettivi.compilazione)) {
      const clubIds = club.partecipazioni.filter((p) => p.competizioneId === competizioneId).map((p) => p.clubId);
      expect(clubIds.length).toBeGreaterThan(0);
      for (const [ruoloId, quota] of Object.entries(quote)) {
        const conNome = new Set(g.incarichi.filter((i) => inCorso(i, g.stagione) && i.ruoloId === ruoloId && clubIds.includes(i.clubId)).map((i) => i.clubId));
        const scarto = Math.abs(conNome.size / clubIds.length - quota) * 100;
        expect(scarto, `${competizioneId} / ${ruoloId}: ${conNome.size} su ${clubIds.length}`).toBeLessThanOrEqual(5);
      }
    }
  });

  it('generati.json: 2-4 Vacanti di lunga data più quelli dei cambi recenti, 1-2 ruoli con Fonti discordanti, nomi Alta e Media', () => {
    const g = generatiSuDisco as FileGenerati;
    const diLungaData = g.vacanti.filter((v) => v.dal! < LIMITE_RECENTI);
    expect(diLungaData.length).toBeGreaterThanOrEqual(2);
    expect(diLungaData.length).toBeLessThanOrEqual(4);
    expect(g.vacanti.length - diLungaData.length).toBe(CAMBI_RECENTI.filter((c) => c.tipo === 'addio').length);
    const discordanti = new Set(g.incarichi.filter((i) => i.attendibilita === 'fonti-discordanti').map((i) => `${i.clubId}|${i.ruoloId}`));
    expect(discordanti.size).toBeGreaterThanOrEqual(1);
    expect(discordanti.size).toBeLessThanOrEqual(2);
    expect(g.incarichi.some((i) => i.attendibilita === 'alta')).toBe(true);
    expect(g.incarichi.some((i) => i.attendibilita === 'media')).toBe(true);
  });

  it('i Vacanti sono quanti indicato', () => {
    const g = genera(ingresso({ obiettivi: { ...OBIETTIVI, vacanti: 3 }, senzaStorico: true }));
    expect(g.vacanti).toHaveLength(3);
    // Chi ha lasciato il ruolo (con `fine`) c'è ancora: nessuno è in carica.
    for (const v of g.vacanti) expect(g.incarichi.some((i) => !i.fine && i.clubId === v.clubId && i.ruoloId === v.ruoloId)).toBe(false);
  });

  it('Fonti discordanti: due persone con fonti diverse', () => {
    const g = genera(ingresso());
    const disc = g.incarichi.filter((i) => i.attendibilita === 'fonti-discordanti');
    expect(disc).toHaveLength(2 * obiettivi.discordanti);
    expect(disc[0].clubId).toBe(disc[1].clubId);
    expect(disc[0].ruoloId).toBe(disc[1].ruoloId);
    expect(disc[0].fonteId).not.toBe(disc[1].fonteId);
    expect(disc[2].clubId).toBe(disc[3].clubId);
  });

  it('con un elenco di esclusione finto resta ripetibile (non serve il file privato)', () => {
    const finti = ['Nome Inventato', 'Altro Nome'];
    expect(genera(ingresso({ escludiNomi: finti }))).toEqual(genera(ingresso({ escludiNomi: finti })));
  });

  it('non genera mai i nomi esclusi', () => {
    const tutti = genera(ingresso()).persone.map((p) => `${p.nome} ${p.cognome}`);
    const g = genera(ingresso({ escludiNomi: tutti.slice(0, 5) }));
    const nomi = new Set(g.persone.map((p) => `${p.nome} ${p.cognome}`));
    for (const n of tutti.slice(0, 5)) expect(nomi.has(n)).toBe(false);
  });

  it('segnala gli obiettivi mancanti', () => {
    const senza = { ...OBIETTIVI, compilazione: { 'serie-a': obiettivi.compilazione['serie-a'] } };
    expect(() => genera(ingresso({ obiettivi: senza }))).toThrow(/serie-d/);
  });
});

describe('incarichi conclusi (F3b)', () => {
  const G = generatiSuDisco as FileGenerati;
  const conFine = G.incarichi.filter((i) => i.fine && i.fine < LIMITE_RECENTI);
  const vacanti = G.vacanti.filter((v) => v.dal! < LIMITE_RECENTI);
  const stessoRuolo = (a: { clubId: string; ruoloId: string }) => (b: { clubId: string; ruoloId: string }) =>
    a.clubId === b.clubId && a.ruoloId === b.ruoloId;
  it('circa 1 club su 8 ha un ex titolare, solo in Direttore sportivo o Allenatore prima squadra', () => {
    const club = new Set(conFine.map((i) => i.clubId));
    expect(club.size).toBe(conFine.length); // al massimo un ex per club
    expect(club.size).toBeGreaterThanOrEqual(5);
    expect(club.size).toBeLessThanOrEqual(8);
    for (const i of conFine) expect(['direttore-sportivo', 'allenatore']).toContain(i.ruoloId);
  });

  it('metà con sostituto (inizio dopo la fine dell\'ex), metà senza (il ruolo è Vacante, con fonte)', () => {
    const conSostituto = conFine.filter((ex) => G.incarichi.some((n) => stessoRuolo(ex)(n) && inCorso(n, G.stagione) && n.inizio));
    const senza = conFine.filter((ex) => vacanti.some(stessoRuolo(ex)));
    expect(conSostituto).toHaveLength(OBIETTIVI.cessati!.conSostituto);
    expect(senza).toHaveLength(OBIETTIVI.vacanti);
    expect(conSostituto.length + senza.length).toBe(conFine.length);
    for (const ex of conSostituto) {
      const nuovo = G.incarichi.find((n) => stessoRuolo(ex)(n) && inCorso(n, G.stagione))!;
      expect(nuovo.inizio! > ex.fine!, `${ex.clubId} / ${ex.ruoloId}`).toBe(true);
      expect(nuovo.dalla).toBe(G.stagione);
    }
    for (const ex of senza) {
      const vac = vacanti.find(stessoRuolo(ex))!;
      expect(G.fonti.some((f) => f.id === vac.fonteId)).toBe(true);
      expect(vac.dal).toBe(ex.fine);
      expect(G.incarichi.some((n) => stessoRuolo(ex)(n) && inCorso(n, G.stagione))).toBe(false);
    }
  });

  it('date dentro la stagione corrente e mai dopo la data di riferimento', () => {
    expect(G.dataRiferimento).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const i of G.incarichi) {
      for (const data of [i.inizio, i.fine]) {
        if (!data) continue;
        expect(stagioneDellaData(data), `${i.id} ${data}`).toBe(G.stagione);
        expect(data <= G.dataRiferimento!, `${i.id} ${data} <= ${G.dataRiferimento}`).toBe(true);
      }
    }
  });

  it('stesso seme → stessi ex titolari; i passi precedenti non cambiano (senza il blocco "cessati" restano gli stessi nomi)', () => {
    expect(genera(ingresso())).toEqual(genera(ingresso()));
    const senza = genera(ingresso({ obiettivi: { ...OBIETTIVI, cessati: undefined, ruoliInPiu: SENZA_RUOLI_IN_PIU }, senzaStorico: true }));
    const con = genera(ingresso({ obiettivi: { ...OBIETTIVI, ruoliInPiu: SENZA_RUOLI_IN_PIU }, senzaStorico: true }));
    expect(con.persone.slice(0, senza.persone.length)).toEqual(senza.persone);
    expect(con.incarichi.filter((i) => !i.fine)).toHaveLength(senza.incarichi.length);
  });

  it('i nomi esclusi non compaiono nemmeno tra gli ex titolari', () => {
    const base = genera(ingresso());
    const idEx = new Set(base.incarichi.filter((i) => i.fine).map((i) => i.personaId));
    const nomiEx = base.persone.filter((p) => idEx.has(p.id)).map((p) => `${p.nome} ${p.cognome}`);
    expect(nomiEx.length).toBeGreaterThan(0);
    const g = genera(ingresso({ escludiNomi: nomiEx }));
    const nomi = new Set(g.persone.map((p) => `${p.nome} ${p.cognome}`));
    for (const n of nomiEx) expect(nomi.has(n)).toBe(false);
  });
});

describe('ruoli in più (F3c)', () => {
  const G = generatiSuDisco as FileGenerati;
  const S = struttura as FileStruttura;
  const partec = (club as FileClub).partecipazioni.filter((p) => p.stagione === G.stagione);
  const clubDi = (competizioneId: string) => partec.filter((p) => p.competizioneId === competizioneId).map((p) => p.clubId);
  const clubCon = (inc: FileGenerati['incarichi'], competizioneId: string) =>
    new Set(inc.filter((i) => inCorso(i, G.stagione) && clubDi(competizioneId).includes(i.clubId)).map((i) => i.clubId));
  const di = (ruoloId: string) => G.incarichi.filter((i) => i.ruoloId === ruoloId && inCorso(i, G.stagione));
  const squadreDi = (clubId: string) => {
    const p = partec.find((x) => x.clubId === clubId)!;
    return S.competizioni.find((c) => c.id === p.competizioneId)!.squadreGiovanili!;
  };

  it('i ruoli nuovi sono dati: fuori organigramma, senza quota di compilazione', () => {
    const nuovi = S.ruoli.filter((r) => r.fuoriStandard).map((r) => r.id);
    // I ruoli di v0.3b (Italia ed estero) si guardano in genera-seed-sql.test.ts.
    expect(nuovi.filter((id) => id in V03B.ordineRuoliDiPrima).sort()).toEqual([
      'allenatore-altra-squadra-giovanile', 'amministratore-delegato', 'capo-scouting', 'co-presidente',
      'coordinatore-settore-giovanile', 'direttore-generale', 'direttore-operativo', 'patron',
    ]);
    for (const quote of Object.values(OBIETTIVI.compilazione)) for (const id of nuovi) expect(quote[id]).toBeUndefined();
  });

  it('club con ciascun ruolo: tanti quanti negli obiettivi', () => {
    for (const [competizioneId, ruoli] of Object.entries(OBIETTIVI_RUOLI_IN_PIU.club)) {
      for (const [ruoloId, quanti] of Object.entries(ruoli)) {
        expect(clubCon(di(ruoloId), competizioneId).size, `${competizioneId} / ${ruoloId}`).toBe(quanti);
      }
    }
  });

  it('Serie A: almeno 5 club con DG, 1 con AD, 1 con patron o co-presidente, 3 con Coordinatore o Capo scouting', () => {
    expect(clubCon(di('direttore-generale'), 'serie-a').size).toBeGreaterThanOrEqual(5);
    expect(clubCon(di('amministratore-delegato'), 'serie-a').size).toBeGreaterThanOrEqual(1);
    const extra = [...di('patron'), ...di('co-presidente')].filter((i) => clubDi('serie-a').includes(i.clubId));
    expect(extra.map((i) => i.ruoloId).sort()).toEqual(['co-presidente', 'patron']);
    const conCoordinamento = new Set([...di('coordinatore-settore-giovanile'), ...di('capo-scouting')]
      .filter((i) => clubDi('serie-a').includes(i.clubId)).map((i) => i.clubId));
    expect(conCoordinamento.size).toBeGreaterThanOrEqual(3);
  });

  it('squadra seguita: almeno 3 club con scout che la mostrano e 3 con allenatori di altre squadre, sempre di quella competizione', () => {
    const scout = [...di('scouting-settore-giovanile'), ...di('capo-scouting')].filter((i) => i.qualifica);
    expect(new Set(scout.map((i) => i.clubId)).size).toBeGreaterThanOrEqual(3);
    const allenatori = di('allenatore-altra-squadra-giovanile');
    expect(new Set(allenatori.map((i) => i.clubId)).size).toBeGreaterThanOrEqual(3);
    for (const i of [...scout, ...allenatori]) expect(squadreDi(i.clubId), `${i.id} ${i.qualifica}`).toContain(i.qualifica);
    // Le altre squadre non sono la principale e in un club non si ripetono.
    for (const i of allenatori) {
      const p = partec.find((x) => x.clubId === i.clubId)!;
      expect(i.qualifica).not.toBe(S.competizioni.find((c) => c.id === p.competizioneId)!.squadraGiovanilePrincipale);
      expect(allenatori.filter((x) => x.clubId === i.clubId && x.qualifica === i.qualifica)).toHaveLength(1);
    }
  });

  it('la qualifica è solo la squadra seguita; patron e co-presidenti solo dove c\'è un Presidente', () => {
    const conQualifica = new Set(S.ruoli.filter((r) => r.conQualifica).map((r) => r.id));
    for (const i of G.incarichi.filter((x) => x.qualifica)) expect(conQualifica.has(i.ruoloId), i.id).toBe(true);
    for (const i of G.incarichi.filter((x) => x.qualifica)) {
      expect(S.competizioni.flatMap((c) => c.squadreGiovanili ?? []), i.id).toContain(i.qualifica);
    }
    for (const e of [...di('patron'), ...di('co-presidente')]) {
      expect(di('presidente').some((i) => i.clubId === e.clubId && !i.fine)).toBe(true);
    }
  });

  it('gli altri dati non cambiano: stesse persone, fonti e incarichi di prima, più la qualifica', () => {
    const senza = genera(ingresso({ obiettivi: { ...OBIETTIVI, ruoliInPiu: SENZA_RUOLI_IN_PIU }, senzaStorico: true }));
    const con = genera(ingresso({ senzaStorico: true }));
    expect(con.persone.slice(0, senza.persone.length)).toEqual(senza.persone);
    expect(con.fonti.slice(0, senza.fonti.length)).toEqual(senza.fonti);
    expect(con.vacanti).toEqual(senza.vacanti);
    const senzaQualifica = con.incarichi.slice(0, senza.incarichi.length).map(({ qualifica: _q, ...i }) => i);
    expect(senzaQualifica).toEqual(senza.incarichi);
  });

  it('stesso seme → stessi dati; il file su disco ha le qualifiche', () => {
    expect(genera(ingresso())).toEqual(genera(ingresso()));
    expect(G.incarichi.filter((i) => i.qualifica).length).toBeGreaterThan(0);
  });
});

describe('numeri casuali ripetibili', () => {
  it('stesso seme, stessa sequenza; mescola non cambia l\'originale', () => {
    const a = creaCasuale(7), b = creaCasuale(7);
    expect([a.numero(), a.numero(), a.intero(1, 6)]).toEqual([b.numero(), b.numero(), b.intero(1, 6)]);
    const elenco = [1, 2, 3, 4, 5];
    const m = creaCasuale(1).mescola(elenco);
    expect(elenco).toEqual([1, 2, 3, 4, 5]);
    expect([...m].sort()).toEqual(elenco);
  });
});
