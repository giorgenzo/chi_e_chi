import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Competizione, Paese } from '../../domain/types';
import {
  competizioneScelta, conCompetizione, conGirone, conPaese, creaMemoriaScelta, gironeScelto, paeseScelto, pulisciScelta,
  type SceltaEsplora,
} from './scelta';

const paesi: Paese[] = [{ id: 'it', nome: 'Italia', ordine: 1 }, { id: 'ch', nome: 'Svizzera', ordine: 2 }];
const comp = (id: string, paeseId: string, gironi: Competizione['gironi'] = []): Competizione =>
  ({ id, paeseId, nome: id, livello: 1, squadraGiovanilePrincipale: 'Primavera', gironi, zone: [] });
const serieA = comp('serie-a', 'it');
const serieD = comp('serie-d', 'it', [
  { id: 'A', nome: 'Girone A', incluso: true },
  { id: 'B', nome: 'Girone B', incluso: false },
]);
const superLeague = comp('super-league', 'ch');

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
  it('senza nulla di ricordato: primo paese, competizione più alta, primo girone incluso', () => {
    const s: SceltaEsplora = {};
    expect(paeseScelto(s, paesi)?.id).toBe('it');
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-a');
    expect(gironeScelto(s, serieD)?.id).toBe('A');
    expect(gironeScelto(s, serieA)).toBeUndefined();
  });

  it('ricorda la competizione di ogni paese e il girone di ogni competizione', () => {
    let s: SceltaEsplora = {};
    s = conCompetizione(s, 'it', 'serie-d');
    s = conGirone(s, 'serie-d', 'B');
    s = conPaese(s, 'ch');
    expect(paeseScelto(s, paesi)?.id).toBe('ch');
    expect(competizioneScelta(s, 'ch', [superLeague])?.id).toBe('super-league');
    // Tornando in Italia si ritrovano Serie D e Girone B.
    s = conPaese(s, 'it');
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-d');
    expect(gironeScelto(s, serieD)?.id).toBe('B');
  });

  it('un girone non incluso scelto dall\'utente resta scelto', () => {
    expect(gironeScelto(conGirone({}, 'serie-d', 'B'), serieD)).toMatchObject({ id: 'B', incluso: false });
  });

  it('valori ricordati che non esistono più: si torna ai predefiniti', () => {
    const s: SceltaEsplora = { paeseId: 'xx', competizioni: { it: 'serie-z' }, gironi: { 'serie-d': 'Z' } };
    expect(paeseScelto(s, paesi)?.id).toBe('it');
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-a');
    expect(gironeScelto(s, serieD)?.id).toBe('A');
  });

  it('un valore rovinato sul telefono non rompe la schermata', () => {
    expect(pulisciScelta(null)).toEqual({ paeseId: undefined, competizioni: undefined, gironi: undefined });
    expect(pulisciScelta('testo')).toEqual({});
    expect(pulisciScelta({ paeseId: 3, competizioni: ['a'], gironi: { 'serie-d': 'A', x: 1 } }))
      .toEqual({ paeseId: undefined, competizioni: undefined, gironi: { 'serie-d': 'A' } });
  });
});

describe('Esplora: memoria dei selettori sul telefono', () => {
  it('la scelta si salva nel localStorage e si ritrova alla riapertura', () => {
    const storage = storageFinto();
    vi.stubGlobal('window', { localStorage: storage });
    const prima = creaMemoriaScelta('prova:scelta');
    prima.set((s) => conGirone(conCompetizione(s, 'it', 'serie-d'), 'serie-d', 'A'));
    expect(JSON.parse(storage.m.get('chiechi:prova:scelta')!)).toEqual({ paeseId: 'it', competizioni: { it: 'serie-d' }, gironi: { 'serie-d': 'A' } });

    // "Riapertura dell'app": un nuovo archivio legge ciò che c'è sul telefono.
    const dopo = creaMemoriaScelta('prova:scelta');
    const s = pulisciScelta(dopo.get());
    expect(competizioneScelta(s, 'it', [serieA, serieD])?.id).toBe('serie-d');
    expect(gironeScelto(s, serieD)?.id).toBe('A');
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
    expect(() => m.set((s) => conPaese(s, 'ch'))).not.toThrow();
    expect(m.get().paeseId).toBe('ch');
  });

  it('JSON rovinato nel localStorage: si riparte dai predefiniti', () => {
    const storage = storageFinto();
    storage.m.set('chiechi:prova:rovinato', '{non è json');
    vi.stubGlobal('window', { localStorage: storage });
    expect(pulisciScelta(creaMemoriaScelta('prova:rovinato').get())).toEqual({});
  });
});
