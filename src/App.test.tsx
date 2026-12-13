// Le rotte si aprono e la barra in basso sta solo nelle due sezioni. Disegno senza browser:
// controlla la struttura, non i tocchi (quelli si provano sul telefono).
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { DataProvider } from './data/dati';
import { DemoDataService } from './data/DemoDataService';

// `dati.tsx` non dà lo snapshot "lato server", che serve solo a questo disegno di prova: lo aggiunge il test.
vi.mock('react', async (originale) => {
  const react = await originale<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(iscrivi: (f: () => void) => () => void, leggi: () => T, lato?: () => T) =>
      react.useSyncExternalStore(iscrivi, leggi, lato ?? leggi),
  };
});

const apri = (percorso: string) => renderToStaticMarkup(
  <DataProvider service={new DemoDataService()}>
    <MemoryRouter initialEntries={[percorso]}><App /></MemoryRouter>
  </DataProvider>,
);

describe('rotte e barra in basso', () => {
  it.each([
    ['/', 'Esplora'], ['/novita', 'Novità'],
  ])('%s ha la barra con la voce "%s" scelta', (percorso, voce) => {
    const html = apri(percorso);
    expect(html).toContain('aria-label="Sezioni"');
    expect(html).toMatch(new RegExp(`aria-current="page"><svg.*?</svg>${voce}</button>`));
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it.each([
    ['/club/lugano', 'scheda'], ['/persona/p-0001', 'Profilo'], ['/persona/p-0001/rete', 'Rete'],
    ['/confronto/p-0001', 'Confronto'], ['/confronto/p-0001/p-0002', 'Confronto'],
  ])('%s si apre, senza barra', (percorso, titolo) => {
    const html = apri(percorso);
    expect(html).not.toContain('aria-label="Sezioni"');
    if (titolo !== 'scheda') expect(html).toContain(`<h1 class="titolo">${titolo}</h1>`);
  });
});
