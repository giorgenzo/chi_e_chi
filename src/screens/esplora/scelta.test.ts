import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Competizione } from '../../domain/types';
import type { Campionato } from './europa';
import {
  campionatoAperto, competizioneScelta, conCampionato, conCompetizione, conGirone, conVoce, creaMemoriaScelta, gironeScelto,
  pulisciScelta, voceScelta, type SceltaEsplora,
} from './scelta';

const comp = (id: string, paeseId: string, gironi: Competizione['gironi'] = []): Competizione =>
  ({ id, paeseId, nome: id, livello: 1, squadraGiovanilePrincipale: 'Primavera', gironi, zone: [] });
const serieA = comp('serie-a', 'it');
const serieD = comp('serie-d', 'it', [
  { id: 'A', nome: 'Girone A', incluso: true },
  { id: 'B', nome: 'Girone B', incluso: false },
]);
const superLeague = comp('super-league', 'ch');
const bundesliga = comp('bundesliga', 'de');
const campionati: Campionato[] = [
  { paese: { id: 'ch', nome: 'Svizzera', ordine: 2 }, competizione: superLeague, club: 12 },
  { paese: { id: 'de', nome: 'Germania', ordine: 4 }, competizione: bundesliga, club: 18 },
];

/** localStorage finto, in memoria. */
function storageFinto() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    m,
  };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('Esplora: scelta dei selettori', () => {
  it('senza nulla di ricordato: Italia, competizione più alta, primo girone incluso; Europa parte dall’elenco', () => {
    const s: SceltaEsplora = {};
    expect(voceScelta(s)).toBe('italia');
    expect(campionatoAperto(s, campionati)).toBeUndefined();
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-a');
    expect(gironeScelto(s, serieD)?.id).toBe('A');
    expect(gironeScelto(s, serieA)).toBeUndefined();
  });

  it('ricorda la voce, la competizione, il girone e il campionato aperto', () => {
    let s: SceltaEsplora = {};
    s = conCompetizione(s, 'it', 'serie-d');
    s = conGirone(s, 'serie-d', 'B');
    s = conCampionato(conVoce(s, 'europa'), 'bundesliga');
    expect(voceScelta(s)).toBe('europa');
    expect(campionatoAperto(s, campionati)?.competizione.id).toBe('bundesliga');
    // Tornando in Italia si ritrovano Serie D e Girone B, e il campionato estero resta ricordato.
    s = conVoce(s, 'italia');
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-d');
    expect(gironeScelto(s, serieD)?.id).toBe('B');
    expect(campionatoAperto(conVoce(s, 'europa'), campionati)?.competizione.id).toBe('bundesliga');
  });

  it('se si era nell’elenco, si ritrova l’elenco', () => {
    const s = conCampionato(conCampionato(conVoce({}, 'europa'), 'bundesliga'), null);
    expect(voceScelta(s)).toBe('europa');
    expect(campionatoAperto(s, campionati)).toBeUndefined();
  });

  it('un girone non incluso scelto dall\'utente resta scelto', () => {
    expect(gironeScelto(conGirone({}, 'serie-d', 'B'), serieD)).toMatchObject({ id: 'B', incluso: false });
  });

  it('valori ricordati che non esistono più: si torna ai predefiniti', () => {
    const s: SceltaEsplora = { voce: 'europa', campionato: 'sparito', competizioni: { it: 'serie-z' }, gironi: { 'serie-d': 'Z' } };
    expect(campionatoAperto(s, campionati)).toBeUndefined();
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-a');
    expect(gironeScelto(s, serieD)?.id).toBe('A');
  });

  it('un valore rovinato sul telefono non rompe la schermata', () => {
    const vuota = { voce: undefined, campionato: undefined, paeseId: undefined, competizioni: undefined, gironi: undefined };
    expect(pulisciScelta(null)).toEqual({});
    expect(pulisciScelta('testo')).toEqual({});
    expect(pulisciScelta({ voce: 'asia', campionato: 7, paeseId: 3, competizioni: ['a'], gironi: { 'serie-d': 'A', x: 1 } }))
      .toEqual({ ...vuota, gironi: { 'serie-d': 'A' } });
  });
});

describe('Esplora: memoria di prima (Paese ▸ Competizione ▸ Girone)', () => {
  it('chi aveva la Svizzera la ritrova dentro Europa, con il suo campionato aperto', () => {
    // Con un solo campionato nessuno toccava la competizione: nella memoria c'è solo il paese.
    const s = pulisciScelta({ paeseId: 'ch' });
    expect(voceScelta(s)).toBe('europa');
    expect(campionatoAperto(s, campionati)?.competizione.id).toBe('super-league');
  });

  it('il campionato ricordato per quel paese vince sul primo', () => {
    const due: Campionato[] = [...campionati, { paese: campionati[0].paese, competizione: comp('challenge', 'ch'), club: 10 }];
    const s = pulisciScelta({ paeseId: 'ch', competizioni: { ch: 'challenge' } });
    expect(campionatoAperto(s, due)?.competizione.id).toBe('challenge');
  });

  it('chi aveva l’Italia resta in Italia, con Serie D e girone; Europa parte dall’elenco', () => {
    const s = pulisciScelta({ paeseId: 'it', competizioni: { it: 'serie-d', ch: 'super-league' }, gironi: { 'serie-d': 'B' } });
    expect(voceScelta(s)).toBe('italia');
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-d');
    expect(gironeScelto(s, serieD)?.id).toBe('B');
    expect(campionatoAperto(s, campionati)).toBeUndefined();
  });

  it('dalla Svizzera di prima si passa in Italia, si sceglie la Serie D e al ritorno c’è ancora la Svizzera', () => {
    let s = pulisciScelta({ paeseId: 'ch' });
    s = conCompetizione(conVoce(s, 'italia'), 'it', 'serie-d');
    expect(campionatoAperto(conVoce(s, 'europa'), campionati)?.competizione.id).toBe('super-league');
  });

  it('un paese di prima che non ha più campionati: elenco, senza errori', () => {
    const s = pulisciScelta({ paeseId: 'xx' });
    expect(voceScelta(s)).toBe('europa');
    expect(campionatoAperto(s, campionati)).toBeUndefined();
  });
});

describe('Esplora: memoria dei selettori sul telefono', () => {
  it('la scelta si salva nel localStorage e si ritrova alla riapertura', () => {
    const storage = storageFinto();
    vi.stubGlobal('window', { localStorage: storage });
    const prima = creaMemoriaScelta('prova:scelta');
    prima.set((s) => conGirone(conCompetizione(s, 'it', 'serie-d'), 'serie-d', 'A'));
    expect(JSON.parse(storage.m.get('chiechi:prova:scelta')!)).toEqual({ competizioni: { it: 'serie-d' }, gironi: { 'serie-d': 'A' } });

    // "Riapertura dell'app": un nuovo archivio legge ciò che c'è sul telefono.
    const dopo = creaMemoriaScelta('prova:scelta');
    const s = pulisciScelta(dopo.get());
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-d');
    expect(gironeScelto(s, serieD)?.id).toBe('A');
  });

  it('«si era nell’elenco» resta anche dopo la riapertura', () => {
    vi.stubGlobal('window', { localStorage: storageFinto() });
    creaMemoriaScelta('prova:elenco').set((s) => conCampionato(conVoce(s, 'europa'), null));
    const s = pulisciScelta(creaMemoriaScelta('prova:elenco').get());
    expect(s.campionato).toBeNull();
    expect(campionatoAperto(s, campionati)).toBeUndefined();
  });

  it('se il telefono blocca lo spazio (navigazione privata) la scelta resta in memoria', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => { throw new Error('bloccato'); },
        setItem: () => { throw new Error('bloccato'); },
      },
    });
    const m = creaMemoriaScelta('prova:bloccato');
    expect(m.get()).toEqual({});
    expect(() => m.set((s) => conVoce(s, 'europa'))).not.toThrow();
    expect(m.get().voce).toBe('europa');
  });

  it('JSON rovinato nel localStorage: si riparte dai predefiniti', () => {
    const storage = storageFinto();
    storage.m.set('chiechi:prova:rovinato', '{non è json');
    vi.stubGlobal('window', { localStorage: storage });
    expect(pulisciScelta(creaMemoriaScelta('prova:rovinato').get())).toEqual({});
  });
});
