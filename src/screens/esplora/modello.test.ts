import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from '../../data/caricaDemo';
import type { ClassificaGirone } from '../../data/DataService';
import { DemoDataService } from '../../data/DemoDataService';
import type { DatiDemo } from '../../data/formatoFile';
import type { Club, Competizione, RigaClassifica, Zona } from '../../domain/types';
import { cardDellaClassifica, descrizioneCard, statoLista, testoGironeNonIncluso, zonaDellaCard } from './modello';

const ORA = new Date('2026-12-08T12:00:00Z');

/** Posizioni 1..n in ordine sparso (come può arrivare da una fonte), punti decrescenti. */
function righeSparse(ids: string[]): RigaClassifica[] {
  const righe = ids.map((clubId, i) => ({ clubId, posizione: i + 1, punti: 60 - i * 3, giocate: 14 }));
  // Ordine sparso ma ripetibile: pari al contrario, poi dispari.
  return [...righe.filter((_, i) => i % 2 === 0).reverse(), ...righe.filter((_, i) => i % 2 === 1)];
}

/**
 * Dati veri della demo (struttura, zone) con gironi pieni di club di prova:
 * 20 in Serie A, 18 in Serie D Girone A, 12 in Super League. Nomi di club inventati.
 */
function datiPieni(): DatiDemo {
  const d = caricaDatiDemo(ORA);
  const a = d.classifiche[0].attribuzione;
  const gironi: { competizioneId: string; gironeId?: string; paeseId: string; n: number }[] = [
    { competizioneId: 'serie-a', paeseId: 'it', n: 20 },
    { competizioneId: 'serie-d', gironeId: 'A', paeseId: 'it', n: 18 },
    { competizioneId: 'super-league', paeseId: 'ch', n: 12 },
  ];
  d.club = [];
  d.partecipazioni = [];
  d.classifiche = [];
  for (const g of gironi) {
    const ids = Array.from({ length: g.n }, (_, i) => `${g.competizioneId}-${i + 1}`);
    d.club.push(...ids.map((id, i): Club => ({ id, nome: `Club di prova ${i + 1}`, citta: 'Città', paeseId: g.paeseId })));
    d.partecipazioni.push(...ids.map((clubId) => ({ clubId, competizioneId: g.competizioneId, stagione: d.stagione, gironeId: g.gironeId })));
    d.classifiche.push({ competizioneId: g.competizioneId, gironeId: g.gironeId, stagione: d.stagione, attribuzione: a, righe: righeSparse(ids) });
  }
  return d;
}

/** "1:Promozione" per ogni card, in ordine. */
async function zoneDi(competizioneId: string, gironeId?: string): Promise<string[]> {
  const k = (await new DemoDataService(datiPieni()).classifica(competizioneId, gironeId))!;
  return cardDellaClassifica(k).map((c) => `${c.posizione}:${c.zona?.etichetta ?? '-'}`);
}

describe('Esplora: ordine di classifica', () => {
  it('le card seguono la posizione, qualunque sia l\'ordine della fonte (20 club)', async () => {
    const k = (await new DemoDataService(datiPieni()).classifica('serie-a'))!;
    const card = cardDellaClassifica(k);
    expect(card.map((c) => c.posizione)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(card[0]).toMatchObject({ club: { id: 'serie-a-1' }, punti: 60 });
  });

  it('ordina anche righe non ordinate; a pari posizione tiene l\'ordine della fonte', () => {
    const club = (id: string) => ({ id, nome: id, citta: 'X', paeseId: 'it' });
    const k = { righe: [
      { club: club('c'), clubId: 'c', posizione: 3, punti: 10, giocate: 5 },
      { club: club('a'), clubId: 'a', posizione: 1, punti: 15, giocate: 5 },
      { club: club('b1'), clubId: 'b1', posizione: 2, punti: 12, giocate: 5 },
      { club: club('b2'), clubId: 'b2', posizione: 2, punti: 12, giocate: 5 },
    ] } as ClassificaGirone;
    expect(cardDellaClassifica(k).map((c) => c.club.id)).toEqual(['a', 'b1', 'b2', 'c']);
  });
});

describe('Esplora: zone di classifica', () => {
  it('Serie A: solo retrocessione, 18°-20°', async () => {
    const z = await zoneDi('serie-a');
    expect(z.slice(0, 17).every((x) => x.endsWith(':-'))).toBe(true);
    expect(z.slice(17)).toEqual(['18:Retrocessione', '19:Retrocessione', '20:Retrocessione']);
  });

  it('Serie D Girone A: promozione 1°, playoff 2°-5°, playout 13°-16°, retrocessione 17°-18°', async () => {
    expect(await zoneDi('serie-d', 'A')).toEqual([
      '1:Promozione', '2:Playoff', '3:Playoff', '4:Playoff', '5:Playoff',
      '6:-', '7:-', '8:-', '9:-', '10:-', '11:-', '12:-',
      '13:Playout', '14:Playout', '15:Playout', '16:Playout',
      '17:Retrocessione', '18:Retrocessione',
    ]);
  });

  it('Super League: spareggio 11°, retrocessione 12°', async () => {
    const z = await zoneDi('super-league');
    expect(z.slice(0, 10).every((x) => x.endsWith(':-'))).toBe(true);
    expect(z.slice(10)).toEqual(['11:Spareggio', '12:Retrocessione']);
  });

  it('solo i 4 tipi: una fascia diversa (es. europea) non compare', () => {
    const zonaEuropea = { tipo: 'europa', da: 1, a: 4, etichetta: 'Champions League' } as unknown as Zona;
    expect(zonaDellaCard({ zona: zonaEuropea })).toBeUndefined();
    expect(zonaDellaCard({ zona: undefined })).toBeUndefined();
    expect(zonaDellaCard({ zona: { tipo: 'salvezza', da: 13, a: 16 } })).toEqual({ tipo: 'salvezza', etichetta: 'Salvezza' });
    expect(zonaDellaCard({ zona: { tipo: 'salvezza', da: 13, a: 16, etichetta: 'Playout' } })).toEqual({ tipo: 'salvezza', etichetta: 'Playout' });
  });

  it('descrizione per il lettore di schermo, con la zona', () => {
    const club = { id: 'x', nome: 'Club X', citta: 'Città X', paeseId: 'it' };
    expect(descrizioneCard({ club, citta: 'Città X', posizione: 3, punti: 26, zona: { tipo: 'playoff', etichetta: 'Playoff' } }))
      .toBe('3°, Club X, Città X, 26 punti, zona Playoff');
    expect(descrizioneCard({ club, posizione: 9, punti: 1 })).toBe('9°, Club X, 1 punto');
  });
});

describe('Esplora: la città', () => {
  const card = async (paese: string, competizione: string) => {
    const s = new DemoDataService(caricaDatiDemo(ORA));
    const c = (await s.competizioni(paese)).find((x) => x.id === competizione)!;
    const girone = c.gironi.find((g) => g.incluso);
    const classifica = await s.classifica(c.id, girone?.id);
    const stato = statoLista({ competizione: c, girone, classifica, pronta: true, clubPronti: true });
    if (stato.tipo !== 'classifica') throw new Error(stato.tipo);
    return stato.card;
  };

  it('c’è anche in un campionato estero senza classifica, con i club in ordine alfabetico', async () => {
    const s = new DemoDataService(caricaDatiDemo(ORA));
    const [c] = await s.competizioni('at');
    const club = (await s.clubDelGirone(c.id))!;
    const stato = statoLista({ competizione: c, pronta: true, club, clubPronti: true });
    if (stato.tipo !== 'senza-classifica') throw new Error(stato.tipo);
    expect(stato.card.map((x) => x.club.nome)).toEqual(club.map((x) => x.nome));
    expect(stato.card.map((x) => x.citta)).toEqual(club.map((x) => x.citta));
  });

  it('c’è in Serie D e fuori dall’Italia, non in Serie A, B e C', async () => {
    for (const [paese, competizione] of [['it', 'serie-d'], ['ch', 'super-league']]) {
      expect((await card(paese, competizione)).every((c) => c.citta === c.club.citta)).toBe(true);
    }
    for (const competizione of ['serie-a', 'serie-b', 'serie-c']) {
      expect((await card('it', competizione)).every((c) => c.citta === undefined)).toBe(true);
    }
  });
});

describe('Esplora: stato della lista', () => {
  const serieD = (): Competizione => ({
    id: 'serie-d', paeseId: 'it', nome: 'Serie D', livello: 4, squadraGiovanilePrincipale: 'Juniores Nazionale U19', zone: [],
    gironi: [{ id: 'A', nome: 'Girone A', incluso: true }, { id: 'B', nome: 'Girone B', incluso: false }],
  });

  it('girone non incluso: lo stato "Girone non incluso", senza chiedere la classifica', () => {
    const c = serieD();
    expect(statoLista({ competizione: c, girone: c.gironi[1], pronta: false, clubPronti: false }))
      .toEqual({ tipo: 'non-incluso', testo: 'Girone non incluso. Disponibile: Girone A.' });
  });

  it('girone incluso senza classifica: i club in ordine alfabetico, senza posizione, punti né zona', async () => {
    const d = structuredClone(caricaDatiDemo(ORA));
    d.classifiche = d.classifiche.filter((k) => !(k.competizioneId === 'serie-d' && k.gironeId === 'B'));
    const s = new DemoDataService(d);
    const c = (await s.competizioni('it')).find((x) => x.id === 'serie-d')!;
    const b = c.gironi.find((g) => g.id === 'B')!;
    expect(await s.classifica('serie-d', 'B')).toBeUndefined();
    const club = (await s.clubDelGirone('serie-d', 'B'))!;
    const stato = statoLista({ competizione: c, girone: b, pronta: true, club, clubPronti: true });
    if (stato.tipo !== 'senza-classifica') throw new Error(stato.tipo);
    expect(stato.testo).toBe('Classifica non disponibile');
    expect(stato.card).toHaveLength(18);
    const nomi = stato.card.map((x) => x.club.nome);
    expect(nomi).toEqual([...nomi].sort((x, y) => x.localeCompare(y, 'it')));
    expect(stato.card.every((x) => x.posizione === undefined && x.punti === undefined && !x.zona)).toBe(true);
    expect(descrizioneCard(stato.card[0])).toBe(`${stato.card[0].club.nome}, ${stato.card[0].club.citta}`);
  });

  it('finché mancano la classifica o i club non compare la scritta «non disponibile»', () => {
    const c = serieD();
    const base = { competizione: c, girone: c.gironi[0] };
    expect(statoLista({ ...base, pronta: false, clubPronti: false }).tipo).toBe('caricamento');
    expect(statoLista({ ...base, pronta: true, clubPronti: false }).tipo).toBe('caricamento');
  });

  it('girone non incluso con i dati della demo: il servizio non ha la classifica', async () => {
    // Dal v0.3b i gironi di Serie D ci sono tutti: se ne toglie uno per provare lo stato.
    const d = structuredClone(caricaDatiDemo(ORA));
    d.competizioni.find((x) => x.id === 'serie-d')!.gironi.find((g) => g.id === 'B')!.incluso = false;
    const s = new DemoDataService(d);
    const c = (await s.competizioni('it')).find((x) => x.id === 'serie-d')!;
    const b = c.gironi.find((g) => g.id === 'B')!;
    expect(b.incluso).toBe(false);
    expect(await s.classifica('serie-d', 'B')).toBeUndefined();
    expect(await s.clubDelGirone('serie-d', 'B')).toBeUndefined();
    expect(statoLista({ competizione: c, girone: b, pronta: true, clubPronti: true }).tipo).toBe('non-incluso');
  });

  it('testo con uno, più o nessun girone incluso', () => {
    const c = serieD();
    expect(testoGironeNonIncluso(c)).toBe('Girone non incluso. Disponibile: Girone A.');
    c.gironi[1].incluso = true;
    expect(testoGironeNonIncluso(c)).toBe('Girone non incluso. Disponibili: Girone A, Girone B.');
    expect(testoGironeNonIncluso({ gironi: [] })).toBe('Girone non incluso.');
  });

  it('caricamento, classifica, non disponibile, vuota', async () => {
    const c = serieD();
    const k = (await new DemoDataService(datiPieni()).classifica('serie-d', 'A'))!;
    const base = { competizione: c, girone: c.gironi[0], clubPronti: false };
    expect(statoLista({ pronta: false, clubPronti: false }).tipo).toBe('caricamento');
    expect(statoLista({ ...base, pronta: false }).tipo).toBe('caricamento');
    const s = statoLista({ ...base, classifica: k, pronta: true });
    expect(s.tipo === 'classifica' && s.card.length).toBe(18);
    expect(statoLista({ ...base, pronta: true, club: [], clubPronti: true }).tipo).toBe('non-disponibile');
    expect(statoLista({ ...base, classifica: { ...k, righe: [] }, pronta: true }).tipo).toBe('vuota');
  });
});
