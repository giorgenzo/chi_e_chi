// Esplora disegnata senza browser: prima riga, elenco di Europa, campionato aperto, memoria di prima.
// Controlla cosa c'è a schermo, non i tocchi (quelli si provano sul telefono).
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { caricaDatiDemo } from '../data/caricaDemo';
import { chiavi } from '../data/dati';
import { DemoDataService } from '../data/DemoDataService';
import { chiaveCampionati, leggiCampionati, paesiEsteri } from './esplora/europa';

// `dati.tsx` non dà lo snapshot "lato server", che serve solo a questo disegno di prova: lo aggiunge il test.
vi.mock('react', async (originale) => {
  const react = await originale<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(iscrivi: (f: () => void) => () => void, leggi: () => T, lato?: () => T) =>
      react.useSyncExternalStore(iscrivi, leggi, lato ?? leggi),
  };
});

const servizio = new DemoDataService(caricaDatiDemo(new Date('2026-12-29T12:00:00Z')));

/** Ciò che la schermata chiederebbe: nel disegno di prova gli effetti non girano, lo si mette in cache prima. */
async function letture(): Promise<[string, Promise<unknown>][]> {
  const paesi = await servizio.paesi();
  return [
    [chiavi.paesi(), Promise.resolve(paesi)],
    [chiavi.competizioni('it'), servizio.competizioni('it')],
    [chiaveCampionati(paesiEsteri(paesi)), leggiCampionati(servizio, paesi)],
    [chiavi.classifica('bundesliga-germania'), servizio.classifica('bundesliga-germania')],
    [chiavi.clubDelGirone('bundesliga-germania'), servizio.clubDelGirone('bundesliga-germania')],
    [chiavi.classifica('super-league'), servizio.classifica('super-league')],
    [chiavi.classifica('serie-a'), servizio.classifica('serie-a')],
  ];
}

/** Esplora con ciò che c'è "sul telefono": la scelta si legge all'import, quindi il modulo si ricarica. */
async function apri(memoria?: object) {
  vi.resetModules();
  const salvato = memoria ? JSON.stringify(memoria) : null;
  vi.stubGlobal('window', { localStorage: { getItem: () => salvato, setItem: () => {} } });
  const dati = await import('../data/dati');
  const { Esplora } = await import('./Esplora');
  for (const [chiave, lettura] of await letture()) {
    dati.registraLettura(chiave, lettura);
    await lettura;
  }
  const html = renderToStaticMarkup(
    <dati.DataProvider service={servizio}>
      <MemoryRouter><Esplora /></MemoryRouter>
    </dati.DataProvider>,
  );
  vi.unstubAllGlobals();
  return html;
}

const voceScelta = (html: string) => html.match(/aria-pressed="true"[^>]*>([^<]*)</)?.[1];

describe('Esplora: Italia ed Europa', () => {
  it('prima riga con due sole voci; all’inizio Italia con le sue competizioni', async () => {
    const html = await apri();
    const primaRiga = html.match(/aria-label="Italia o Europa">(.*?)<\/div>/)![1];
    expect([...primaRiga.matchAll(/>([^<>]+)<\/button>/g)].map((m) => m[1])).toEqual(['Italia', 'Europa']);
    expect(voceScelta(html)).toBe('Italia');
    expect(html).toContain('aria-label="Competizione"');
    expect(html).not.toContain('data-campionato');
  });

  it('Europa, elenco: una riga per campionato, senza competizioni né «‹ Campionati»', async () => {
    const html = await apri({ voce: 'europa', campionato: null });
    expect(voceScelta(html)).toBe('Europa');
    expect([...html.matchAll(/data-campionato="([^"]+)"/g)]).toHaveLength(9);
    expect(html).toContain('<span class="nome">Germania</span><span class="meta">Bundesliga · 18 club</span>');
    expect(html).not.toContain('aria-label="Competizione"');
    expect(html).not.toContain('esplora-ritorno');
  });

  it('Europa, campionato aperto: la riga fissa e i club al posto dell’elenco', async () => {
    const html = await apri({ voce: 'europa', campionato: 'bundesliga-germania' });
    expect(html).toContain('Campionati</span><span class="aperto">Germania · Bundesliga</span>');
    expect(html).not.toContain('data-campionato');
    expect([...html.matchAll(/data-club="/g)]).toHaveLength(18);
  });

  it('chi aveva la Svizzera sul telefono la ritrova dentro Europa', async () => {
    const html = await apri({ paeseId: 'ch' });
    expect(voceScelta(html)).toBe('Europa');
    expect(html).toContain('<span class="aperto">Svizzera · Super League</span>');
    expect([...html.matchAll(/data-club="/g)]).toHaveLength(12);
  });
});
