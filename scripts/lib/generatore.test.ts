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
import { stagioneDellaData } from '../../src/domain/stagioni';
import { creaCasuale } from './casuale';
import { genera, type IngressoGeneratore, type Obiettivi } from './generatore';

const OBIETTIVI = obiettivi as unknown as Obiettivi;

const ingresso = (extra: Partial<IngressoGeneratore> = {}): IngressoGeneratore => ({
  struttura: struttura as FileStruttura,
  club: club as FileClub,
  obiettivi: OBIETTIVI,
  ...extra,
});

const coerenza = (g: FileGenerati, c: FileClub = club as FileClub) =>
  verificaCoerenza(componiDatiDemo({ struttura: struttura as FileStruttura, club: c, classifiche: [] as FileClassifica[], generati: g }));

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
        const conNome = new Set(g.incarichi.filter((i) => !i.fine && i.ruoloId === ruoloId && clubIds.includes(i.clubId)).map((i) => i.clubId));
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
        const conNome = new Set(g.incarichi.filter((i) => !i.fine && i.ruoloId === ruoloId && clubIds.includes(i.clubId)).map((i) => i.clubId));
        const scarto = Math.abs(conNome.size / clubIds.length - quota) * 100;
        expect(scarto, `${competizioneId} / ${ruoloId}: ${conNome.size} su ${clubIds.length}`).toBeLessThanOrEqual(5);
      }
    }
  });

  it('generati.json: 2-4 Vacanti in tutto, 1-2 ruoli con Fonti discordanti, nomi Alta e Media', () => {
    const g = generatiSuDisco as FileGenerati;
    expect(g.vacanti.length).toBeGreaterThanOrEqual(2);
    expect(g.vacanti.length).toBeLessThanOrEqual(4);
    const discordanti = new Set(g.incarichi.filter((i) => i.attendibilita === 'fonti-discordanti').map((i) => `${i.clubId}|${i.ruoloId}`));
    expect(discordanti.size).toBeGreaterThanOrEqual(1);
    expect(discordanti.size).toBeLessThanOrEqual(2);
    expect(g.incarichi.some((i) => i.attendibilita === 'alta')).toBe(true);
    expect(g.incarichi.some((i) => i.attendibilita === 'media')).toBe(true);
  });

  it('i ruoli senza nome sono quasi tutti Non trovato: i Vacanti sono quanti indicato', () => {
    const g = genera(ingresso({ obiettivi: { ...OBIETTIVI, vacanti: 3 } }));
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
  const conFine = G.incarichi.filter((i) => i.fine);
  const stessoRuolo = (a: { clubId: string; ruoloId: string }) => (b: { clubId: string; ruoloId: string }) =>
    a.clubId === b.clubId && a.ruoloId === b.ruoloId;
  const classifiche = [classificaA, classificaD, classificaSL] as unknown as FileClassifica[];
  const primaClassifica = classifiche.map((k) => k.attribuzione.dataVersione.slice(0, 10)).sort()[0];

  it('circa 1 club su 8 ha un ex titolare, solo in Direttore sportivo o Allenatore prima squadra', () => {
    const club = new Set(conFine.map((i) => i.clubId));
    expect(club.size).toBe(conFine.length); // al massimo un ex per club
    expect(club.size).toBeGreaterThanOrEqual(5);
    expect(club.size).toBeLessThanOrEqual(8);
    for (const i of conFine) expect(['direttore-sportivo', 'allenatore']).toContain(i.ruoloId);
  });

  it('metà con sostituto (inizio dopo la fine dell\'ex), metà senza (il ruolo è Vacante, con fonte)', () => {
    const conSostituto = conFine.filter((ex) => G.incarichi.some((n) => stessoRuolo(ex)(n) && !n.fine && n.inizio));
    const senza = conFine.filter((ex) => G.vacanti.some(stessoRuolo(ex)));
    expect(conSostituto).toHaveLength(OBIETTIVI.cessati!.conSostituto);
    expect(senza).toHaveLength(OBIETTIVI.vacanti);
    expect(conSostituto.length + senza.length).toBe(conFine.length);
    for (const ex of conSostituto) {
      const nuovo = G.incarichi.find((n) => stessoRuolo(ex)(n) && !n.fine)!;
      expect(nuovo.inizio! > ex.fine!, `${ex.clubId} / ${ex.ruoloId}`).toBe(true);
      expect(nuovo.dalla).toBe(G.stagione);
    }
    for (const ex of senza) {
      const vac = G.vacanti.find(stessoRuolo(ex))!;
      expect(G.fonti.some((f) => f.id === vac.fonteId)).toBe(true);
      expect(G.incarichi.some((n) => stessoRuolo(ex)(n) && !n.fine)).toBe(false);
    }
  });

  it('date dentro la stagione corrente e prima della classifica più vecchia', () => {
    expect(primaClassifica).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const i of G.incarichi) {
      for (const data of [i.inizio, i.fine]) {
        if (!data) continue;
        expect(stagioneDellaData(data), `${i.id} ${data}`).toBe(G.stagione);
        expect(data < primaClassifica, `${i.id} ${data} < ${primaClassifica}`).toBe(true);
      }
    }
  });

  it('stesso seme → stessi ex titolari; i passi precedenti non cambiano (senza il blocco "cessati" restano gli stessi nomi)', () => {
    expect(genera(ingresso())).toEqual(genera(ingresso()));
    const senza = genera(ingresso({ obiettivi: { ...OBIETTIVI, cessati: undefined } }));
    const con = genera(ingresso());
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
