import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from './caricaDemo';
import { DemoDataService } from './DemoDataService';

/**
 * La classifica dell'app è quella della fonte (istantanea di Wikipedia in src/data/demo/classifiche/):
 * stesso ordine, posizioni rinumerate 1…N (anche a pari punti), zone decise dalla posizione.
 * Le zone attese sono quelle di docs/F0-RISULTATI.md: §2 per Serie A, Serie D girone A e Super League;
 * §6 (ipotesi confermate il 23/12/2026) per Serie B, C e gli altri gironi di D.
 */
type ZonaAttesa = { tipo: string; da: number; a: number; etichetta?: string };
const SERIE_C: ZonaAttesa[] = [
  { tipo: 'promozione', da: 1, a: 1 },
  { tipo: 'playoff', da: 2, a: 10 },
  { tipo: 'salvezza', da: 16, a: 19, etichetta: 'Playout' },
  { tipo: 'retrocessione', da: 20, a: 20 },
];
const SERIE_D: ZonaAttesa[] = [
  { tipo: 'promozione', da: 1, a: 1 },
  { tipo: 'playoff', da: 2, a: 5 },
  { tipo: 'salvezza', da: 13, a: 16, etichetta: 'Playout' },
  { tipo: 'retrocessione', da: 17, a: 18 },
];
/** Mancano D-C e D-F: la fonte non superava i controlli (vedi scripts/lib/classifica.test.ts). */
const ZONE_VERIFICATE: Record<string, ZonaAttesa[]> = {
  'serie-a': [{ tipo: 'retrocessione', da: 18, a: 20 }],
  'serie-b': [
    { tipo: 'promozione', da: 1, a: 2 },
    { tipo: 'playoff', da: 3, a: 8 },
    { tipo: 'salvezza', da: 16, a: 17, etichetta: 'Playout' },
    { tipo: 'retrocessione', da: 18, a: 20 },
  ],
  'serie-c/A': SERIE_C,
  'serie-c/B': SERIE_C,
  'serie-c/C': SERIE_C,
  ...Object.fromEntries(['A', 'B', 'D', 'E', 'G', 'H', 'I'].map((g) => [`serie-d/${g}`, SERIE_D])),
  'super-league': [
    { tipo: 'salvezza', da: 11, a: 11, etichetta: 'Spareggio' },
    { tipo: 'retrocessione', da: 12, a: 12 },
  ],
};

const zonaAttesa = (chiave: string, posizione: number) =>
  ZONE_VERIFICATE[chiave].find((z) => posizione >= z.da && posizione <= z.a);

describe('classifica come la fonte', () => {
  const dati = caricaDatiDemo(new Date('2026-12-08T12:00:00Z'));
  const servizio = new DemoDataService(dati);

  it('una classifica per ciascuna voce con un\'istantanea', () => {
    expect(dati.classifiche.map((k) => (k.gironeId ? `${k.competizioneId}/${k.gironeId}` : k.competizioneId)).sort())
      .toEqual(Object.keys(ZONE_VERIFICATE).sort());
  });

  for (const chiave of Object.keys(ZONE_VERIFICATE)) {
    const [competizioneId, gironeId] = chiave.split('/');

    it(`${chiave}: ordine e posizioni dell'app coincidono con la fonte`, async () => {
      const fonte = dati.classifiche.find((k) => k.competizioneId === competizioneId && k.gironeId === gironeId)!;
      const app = (await servizio.classifica(competizioneId, gironeId))!;
      expect(app.righe.map((r) => r.club.id)).toEqual(fonte.righe.map((r) => r.clubId));
      expect(app.righe.map((r) => r.posizione)).toEqual(fonte.righe.map((r) => r.posizione));
      expect(app.righe.map((r) => r.punti)).toEqual(fonte.righe.map((r) => r.punti));
    });

    it(`${chiave}: le zone sono quelle verificate e seguono la posizione`, async () => {
      const fonte = dati.classifiche.find((k) => k.competizioneId === competizioneId && k.gironeId === gironeId)!;
      const app = (await servizio.classifica(competizioneId, gironeId))!;
      app.righe.forEach((r, i) => {
        const attesa = zonaAttesa(chiave, fonte.righe[i].posizione);
        expect(r.zona?.tipo, `${r.club.id} (${fonte.righe[i].posizione}°)`).toBe(attesa?.tipo);
        expect(r.zona?.etichetta, r.club.id).toBe(attesa?.etichetta);
      });
    });
  }
});
