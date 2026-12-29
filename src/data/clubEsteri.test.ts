import { describe, expect, it } from 'vitest';
import { chiave } from '../importazione/testo';
import { caricaDatiDemo } from './caricaDemo';
import { verificaCoerenza } from './coerenza';
import clubEsteri from './demo/club-esteri.json';
import { DemoDataService } from './DemoDataService';
import type { FileClub } from './formatoFile';

/** I campionati esteri (v0.3b): paese, competizione e quanti club. In quest'ordine nei selettori. */
const CAMPIONATI: [paese: string, competizione: string, nome: string, club: number][] = [
  ['de', 'bundesliga-germania', 'Bundesliga', 18],
  ['en', 'premier-league', 'Premier League', 20],
  ['es', 'laliga', 'LaLiga', 20],
  ['fr', 'ligue-1', 'Ligue 1', 18],
  ['nl', 'eredivisie', 'Eredivisie', 18],
  ['be', 'pro-league', 'Pro League', 18],
  ['pt', 'primeira-liga', 'Primeira Liga', 18],
  ['at', 'bundesliga-austria', 'Bundesliga', 12],
];

describe('club esteri 2026-27', () => {
  const d = caricaDatiDemo(new Date('2026-12-29T12:00:00Z'));
  const s = new DemoDataService(d);
  const aggiunti = (clubEsteri as FileClub).club;
  const ids = new Set(aggiunti.map((c) => c.id));

  it('sono 142, nei numeri dell’elenco confermato, tutti nella stagione corrente', () => {
    expect(aggiunti).toHaveLength(142);
    for (const [, competizione, , quanti] of CAMPIONATI) {
      const suoi = d.partecipazioni.filter((p) => p.competizioneId === competizione);
      expect(suoi, competizione).toHaveLength(quanti);
      expect(suoi.every((p) => p.stagione === d.stagione && p.gironeId === undefined && ids.has(p.clubId))).toBe(true);
    }
  });

  it('paesi dopo Italia e Svizzera, una competizione di livello 1 ciascuno, senza gironi né zone', async () => {
    expect((await s.paesi()).map((p) => p.id)).toEqual(['it', 'ch', ...CAMPIONATI.map(([paese]) => paese)]);
    for (const [paese, id, nome] of CAMPIONATI) {
      expect(await s.competizioni(paese), paese).toEqual([expect.objectContaining(
        { id, nome, livello: 1, squadraGiovanilePrincipale: 'U19', gironi: [], zone: [] })]);
    }
  });

  it('il Monaco ha sede nel Principato, che non compare nei selettori', async () => {
    const monaco = d.club.find((c) => c.id === 'monaco')!;
    expect(monaco.paeseId).toBe('mc');
    expect(d.partecipazioni.find((p) => p.clubId === 'monaco')!.competizioneId).toBe('ligue-1');
    expect((await s.paesi()).map((p) => p.id)).not.toContain('mc');
    expect((await s.schedaClub('monaco'))!.paese.nome).toBe('Principato di Monaco');
  });

  it('nessun id e nessun nome ripetuto in tutta l’app, id senza accenti', () => {
    expect(new Set(d.club.map((c) => c.id)).size).toBe(d.club.length);
    expect(new Set(d.club.map((c) => chiave(c.nome))).size).toBe(d.club.length);
    for (const c of aggiunti) expect(c.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(verificaCoerenza(d)).toEqual([]);
  });

  it('non hanno persone né classifica', () => {
    for (const dato of [...d.incarichi, ...d.vacanti, ...d.carriere]) expect(ids.has(dato.clubId), dato.id).toBe(false);
    const esteri = new Set(CAMPIONATI.map(([, competizione]) => competizione));
    expect(d.classifiche.filter((k) => esteri.has(k.competizioneId))).toEqual([]);
  });

  it('senza classifica il campionato mostra i suoi club in ordine alfabetico', async () => {
    for (const [, competizione, , quanti] of CAMPIONATI) {
      expect(await s.classifica(competizione), competizione).toBeUndefined();
      const nomi = (await s.clubDelGirone(competizione))!.map((c) => c.nome);
      expect(nomi, competizione).toHaveLength(quanti);
      expect(nomi).toEqual([...nomi].sort((a, b) => a.localeCompare(b, 'it')));
    }
  });
});
