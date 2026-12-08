import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from './caricaDemo';
import { DemoDataService } from './DemoDataService';

/**
 * La classifica dell'app è quella della fonte (istantanea di Wikipedia in src/data/demo/classifiche/):
 * stesso ordine, stessa posizione (anche a pari punti), zone decise dalla posizione della fonte.
 * Le zone attese sono quelle verificate in docs/F0-RISULTATI.md §2.
 */
const ZONE_VERIFICATE: Record<string, { tipo: string; da: number; a: number; etichetta?: string }[]> = {
  'serie-a': [{ tipo: 'retrocessione', da: 18, a: 20 }],
  'serie-d/A': [
    { tipo: 'promozione', da: 1, a: 1 },
    { tipo: 'playoff', da: 2, a: 5 },
    { tipo: 'salvezza', da: 13, a: 16, etichetta: 'Playout' },
    { tipo: 'retrocessione', da: 17, a: 18 },
  ],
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

  it('una classifica per ciascuna delle tre voci', () => {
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

    it(`${chiave}: le zone sono quelle verificate e seguono la posizione della fonte`, async () => {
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
