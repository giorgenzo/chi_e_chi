// F5b: le 6 trame, lo Storico, le carriere e i cambi recenti per Novità, ritrovati nei dati generati.
import { describe, expect, it } from 'vitest';
import { componiDatiDemo } from '../../src/data/caricaDemo';
import { verificaCoerenza } from '../../src/data/coerenza';
import { DemoDataService } from '../../src/data/DemoDataService';
import type { DatiDemo, FileClassifica, FileClub, FileGenerati, FileStruttura, TrameDemo } from '../../src/data/formatoFile';
import classificaA from '../../src/data/demo/classifiche/serie-a.json';
import classificaD from '../../src/data/demo/classifiche/serie-d-a.json';
import classificaSL from '../../src/data/demo/classifiche/super-league.json';
import club from '../../src/data/demo/club.json';
import generatiSuDisco from '../../src/data/demo/generati.json';
import struttura from '../../src/data/demo/struttura.json';
import { dataRiferimento, TIPI_CAMBIO } from '../../src/domain/novita';
import { inCorso, stagioniTra } from '../../src/domain/stagioni';
import obiettivi from '../obiettivi-compilazione.json';
import { piuGiorni } from './contesto';
import { dataDiRiferimento, genera, type Obiettivi } from './generatore';

const G = generatiSuDisco as unknown as FileGenerati;
const CLUB = club as FileClub;
const CLASSIFICHE = [classificaA, classificaD, classificaSL] as unknown as FileClassifica[];
const RIF = dataDiRiferimento(CLASSIFICHE);

const ingresso = (extra: { seme?: number; dataRiferimento?: string; senzaStorico?: boolean } = {}) => ({
  struttura: struttura as FileStruttura, club: CLUB, obiettivi: obiettivi as unknown as Obiettivi,
  dataRiferimento: RIF, ...extra,
});

/** I dati come li vede l'app, con la classifica ferma a `rif` (che è anche l'«oggi» di chi apre). */
const componi = (g: FileGenerati, rif = RIF): DatiDemo => componiDatiDemo({
  struttura: struttura as FileStruttura, club: CLUB, generati: g,
  classifiche: CLASSIFICHE.map((k) => ({ ...k, attribuzione: { ...k.attribuzione, dataVersione: rif } })),
}, new Date(`${rif}T12:00:00Z`));

const paeseDelClub = (id: string) => CLUB.club.find((c) => c.id === id)!.paeseId;
const competizioneDi = (clubId: string) => CLUB.partecipazioni.find((p) => p.clubId === clubId)?.competizioneId;
const nome = (g: FileGenerati, id: string) => {
  const p = g.persone.find((x) => x.id === id)!;
  return `${p.nome} ${p.cognome}`;
};
const incarichiDi = (g: FileGenerati, id: string) => g.incarichi.filter((i) => i.personaId === id);
const carrieraDi = (g: FileGenerati, id: string) => g.carriere.filter((c) => c.personaId === id);
const oggi = (g: FileGenerati, id: string) => incarichiDi(g, id).find((i) => inCorso(i, g.stagione));
/** Le coppie «club|stagione» in cui è stata una persona, da dirigente, allenatore o calciatore. */
const presenze = (g: FileGenerati, id: string) => new Set([
  ...incarichiDi(g, id).flatMap((i) => stagioniTra(i.dalla, i.alla ?? g.stagione).map((s) => `${i.clubId}|${s}`)),
  ...carrieraDi(g, id).flatMap((c) => stagioniTra(c.dalla, c.alla).map((s) => `${c.clubId}|${s}`)),
]);
const insieme = (g: FileGenerati, a: string, b: string) => [...presenze(g, a)].filter((x) => presenze(g, b).has(x));

const trameDi = (g: FileGenerati): TrameDemo => g.trame!;

describe.each([
  ['generati.json', G],
  ['seme 1', genera(ingresso({ seme: 1 }))],
  ['seme 2', genera(ingresso({ seme: 2 }))],
  ['seme 3', genera(ingresso({ seme: 3 }))],
])('le 6 trame (%s)', (_nome, g) => {
  const t = trameDi(g);

  it('1. ex compagni di squadra, oggi DS e allenatore dello stesso club', () => {
    const [ds, allenatore] = t.exCompagni.map((id) => oggi(g, id)!);
    expect([ds.ruoloId, allenatore.ruoloId]).toEqual(['direttore-sportivo', 'allenatore']);
    expect(ds.clubId).toBe(allenatore.clubId);
    const [a, b] = t.exCompagni.map((id) => new Set(carrieraDi(g, id)
      .flatMap((c) => stagioniTra(c.dalla, c.alla).map((s) => `${c.clubId}|${s}`))));
    expect([...a].filter((x) => b.has(x)).length).toBeGreaterThan(0);
  });

  it('2. catena A-B-C: A e B insieme, B e C insieme, A e C mai', () => {
    const [a, b, c] = t.catena;
    expect(insieme(g, a, b).length).toBeGreaterThan(0);
    expect(insieme(g, b, c).length).toBeGreaterThan(0);
    expect(insieme(g, a, c)).toEqual([]);
    for (const id of t.catena) expect(oggi(g, id)).toBeDefined();
  });

  it('3. due omonimi: stesso nome, due Persone mai nello stesso posto', () => {
    const [a, b] = t.omonimi;
    expect(a).not.toBe(b);
    expect(nome(g, a)).toBe(nome(g, b));
    expect(insieme(g, a, b)).toEqual([]);
    expect(oggi(g, a)!.clubId).not.toBe(oggi(g, b)!.clubId);
    // Sono gli unici due con lo stesso nome.
    expect(new Set(g.persone.map((p) => `${p.nome} ${p.cognome}`)).size).toBe(g.persone.length - 1);
  });

  it('4. DS italiano in Svizzera, ex compagno di un allenatore di Serie A o D; un allenatore U21 ha giocato in Italia', () => {
    const ds = oggi(g, t.dsItaliano)!;
    expect(ds.ruoloId).toBe('direttore-sportivo');
    expect(competizioneDi(ds.clubId)).toBe('super-league');
    expect(carrieraDi(g, t.dsItaliano).some((c) => paeseDelClub(c.clubId) === 'it')).toBe(true);
    const compagno = oggi(g, t.allenatoreCompagno)!;
    expect(compagno.ruoloId).toBe('allenatore');
    expect(['serie-a', 'serie-d']).toContain(competizioneDi(compagno.clubId));
    expect(insieme(g, t.dsItaliano, t.allenatoreCompagno).length).toBeGreaterThan(0);
    const u21 = oggi(g, t.allenatoreU21)!;
    expect(u21.ruoloId).toBe('allenatore-giovanile');
    expect(competizioneDi(u21.clubId)).toBe('super-league');
    expect(carrieraDi(g, t.allenatoreU21).some((c) => paeseDelClub(c.clubId) === 'it')).toBe(true);
  });

  it('5. una persona oggi libera, con l\'ultimo incarico nel 2024-25', () => {
    expect(oggi(g, t.libero)).toBeUndefined();
    expect(incarichiDi(g, t.libero).map((i) => i.alla!).sort().at(-1)).toBe('2024-25');
  });

  it('6. un cambio di ruolo nello stesso club, nello Storico', () => {
    const passati = incarichiDi(g, t.cambioRuolo).filter((i) => i.alla !== undefined && i.alla < g.stagione)
      .sort((a, b) => a.dalla.localeCompare(b.dalla));
    const coppia = passati.find((i, n) => n > 0 && passati[n - 1].clubId === i.clubId && passati[n - 1].ruoloId !== i.ruoloId);
    expect(coppia).toBeDefined();
  });

  it('i dati sono coerenti', () => {
    expect(verificaCoerenza(componi(g))).toEqual([]);
  });
});

describe('le trame nell\'app', () => {
  const s = new DemoDataService(componi(G));
  const t = trameDi(G);

  it('catena: A e C non hanno club in comune, ma B è una conoscenza in comune', async () => {
    const [a, b, c] = t.catena;
    const r = (await s.confronto(a, c))!;
    expect(r.inComune).toEqual([]);
    expect(r.conoscenze.map((x) => x.persona.id)).toContain(b);
  });

  it('la scelta della persona trova tutti e due gli omonimi', async () => {
    const trovate = (await s.cercaPersone(nome(G, t.omonimi[0]))).map((x) => x.persona.id);
    expect(trovate).toEqual(expect.arrayContaining(t.omonimi));
  });

  it('la persona libera ha un «ultimo incarico» in un club che non è nella demo', async () => {
    const p = (await s.profilo(t.libero))!;
    expect(p.attuale).toBeUndefined();
    expect(p.ultimo).toMatchObject({ inDemo: false, alla: '2024-25' });
  });
});

describe('Storico e carriere', () => {
  it('lo Storico parte dal 2016-17, le carriere dal 1995-96', () => {
    const prime = G.incarichi.map((i) => i.dalla).sort();
    expect(prime[0]).toBe('2016-17');
    const carriere = G.carriere.map((c) => c.dalla).sort();
    expect(carriere[0] >= '1995-96').toBe(true);
    expect(carriere[0] < '2000-01').toBe(true);
    expect(G.incarichi.filter((i) => i.alla !== undefined && i.alla < G.stagione).length).toBeGreaterThan(300);
    expect(G.carriere.length).toBeGreaterThan(200);
  });

  it('nessuno è in due posti nella stessa stagione passata', () => {
    for (const p of G.persone) {
      const posti = [...presenze(G, p.id)].map((x) => x.split('|')).filter(([, s]) => s < G.stagione);
      expect(new Set(posti.map(([, s]) => s)).size, p.id).toBe(new Set(posti.map((x) => x.join('|'))).size);
    }
  });

  it('nello Storico ci sono club che oggi non sono nella demo, senza Partecipazione', () => {
    const fuori = new Set([...G.incarichi, ...G.carriere].map((x) => x.clubId).filter((id) => !competizioneDi(id)));
    expect(fuori.size).toBeGreaterThanOrEqual(10);
    expect(CLUB.partecipazioni).toHaveLength(50);
  });

  it('i dati di V1 e F3 restano: stesse persone, fonti e incarichi, più le date dei cambi recenti', () => {
    const base = genera(ingresso({ senzaStorico: true }));
    const tutto = genera(ingresso());
    expect(tutto.persone.slice(0, base.persone.length)).toEqual(base.persone);
    expect(tutto.fonti.slice(0, base.fonti.length)).toEqual(base.fonti);
    base.incarichi.forEach((i, n) => {
      const nuovo = tutto.incarichi[n];
      expect([nuovo.id, nuovo.personaId, nuovo.clubId, nuovo.ruoloId, nuovo.qualifica])
        .toEqual([i.id, i.personaId, i.clubId, i.ruoloId, i.qualifica]);
      if (i.inizio || i.fine) expect(nuovo).toEqual(i); // i casi di F3b non si toccano
    });
    expect(tutto.vacanti.slice(0, base.vacanti.length)).toEqual(base.vacanti);
  });
});

describe('cambi recenti per Novità', () => {
  const d = componi(G, G.dataRiferimento);
  const servizio = new DemoDataService(d);
  const rif = G.dataRiferimento!;
  const recenti = async () => (await servizio.novita()).filter((c) => c.data >= piuGiorni(rif, -27));

  it('la data di riferimento del generatore è quella dell\'app', async () => {
    expect(dataDiRiferimento(CLASSIFICHE)).toBe(dataRiferimento(CLASSIFICHE));
    expect(await servizio.dataRiferimento()).toBe(rif);
  });

  it('25-30 nelle 4 settimane, tutti e 4 i tipi, nei tre campionati e su più ruoli; nessuna data futura', async () => {
    const cambi = await recenti();
    expect(cambi.length).toBeGreaterThanOrEqual(25);
    expect(cambi.length).toBeLessThanOrEqual(30);
    expect(new Set(cambi.map((c) => c.tipo))).toEqual(new Set(TIPI_CAMBIO));
    expect(new Set(cambi.map((c) => c.competizione.id))).toEqual(new Set(['serie-a', 'serie-d', 'super-league']));
    expect(new Set(cambi.map((c) => c.ruoloId)).size).toBeGreaterThanOrEqual(6);
    expect(cambi.every((c) => c.data <= rif)).toBe(true);
  });

  it('con i dati generati ci sono cambi negli ultimi 7 giorni rispetto a dataRiferimento()', async () => {
    const app = new DemoDataService(componiDatiDemo({
      struttura: struttura as FileStruttura, club: CLUB, classifiche: CLASSIFICHE, generati: G,
    }));
    const r = await app.riepilogoSettimana();
    expect(r.al).toBe(await app.dataRiferimento());
    expect(r.totale).toBeGreaterThanOrEqual(8);
    for (const tipo of TIPI_CAMBIO) expect(r.perTipo[tipo], tipo).toBeGreaterThan(0);
  });

  it('coerenti con lo Storico e con gli incarichi di oggi', async () => {
    const titolare = (clubId: string, ruoloId: string) =>
      d.incarichi.filter((i) => i.clubId === clubId && i.ruoloId === ruoloId && inCorso(i, d.stagione));
    for (const c of await recenti()) {
      if (c.tipo === 'ruolo-vacante') {
        expect(d.vacanti.find((v) => v.id === c.rif.id)!.dal).toBe(c.data);
        expect(titolare(c.club.id, c.ruoloId)).toEqual([]);
        continue;
      }
      const i = d.incarichi.find((x) => x.id === c.rif.id)!;
      expect(i.personaId).toBe(c.persona!.id);
      if (c.tipo === 'uscita') {
        expect(i.fine).toBe(c.data);
        expect(titolare(c.club.id, c.ruoloId).map((x) => x.personaId)).not.toContain(i.personaId);
      } else {
        expect(i.inizio).toBe(c.data);
        expect(inCorso(i, d.stagione)).toBe(true);
      }
      if (c.tipo === 'cambio-ruolo') {
        const lasciato = d.incarichi.find((x) => x.personaId === i.personaId && x.ruoloId === c.ruoloPrecedenteId && x.fine)!;
        expect(lasciato.clubId).toBe(i.clubId);
        expect(lasciato.fine! < i.inizio!).toBe(true);
      }
    }
  });

  it('ogni ruolo vacante ha «dal»', () => {
    for (const v of G.vacanti) expect(v.dal, v.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('almeno un cambio è di una persona con una Rete ricca («Chi conosce?»)', async () => {
    const reti = await Promise.all((await recenti()).filter((c) => c.persona)
      .map(async (c) => (await servizio.rete(c.persona!.id))!.totale));
    expect(Math.max(...reti)).toBeGreaterThanOrEqual(20);
  });

  it('rilanciando classifica e generatore più avanti, le date seguono e la settimana non resta vuota', async () => {
    const dopo = '2027-01-20';
    const g = genera(ingresso({ dataRiferimento: dopo }));
    const nuovi = componi(g, dopo);
    expect(verificaCoerenza(nuovi)).toEqual([]);
    const s = new DemoDataService(nuovi);
    expect((await s.riepilogoSettimana()).totale).toBeGreaterThanOrEqual(8);
    expect((await s.novita()).every((c) => c.data <= dopo)).toBe(true);
  });
});
