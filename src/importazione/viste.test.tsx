// La schermata «Importa da file», il tasto nella coda e la rotta. Disegno senza browser: i tocchi si provano sul
// telefono, la logica in StatoImporto.test.ts.
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AccountContext, type DatiAccount } from '../auth/contestoAccount';
import { catalogoDiProva } from '../coda/catalogoDiProva';
import { CodaInMemoria } from '../coda/codaInMemoria';
import { CodaContext } from '../coda/contesto';
import { StatoCoda } from '../coda/StatoCoda';
import { VistaCoda, TESTO_NON_ABILITATO } from '../coda/VistaCoda';
import { DataProvider } from '../data/dati';
import { DemoDataService } from '../data/DemoDataService';
import type { Anteprima } from './anteprima';
import type { FaseImporto } from './StatoImporto';
import { VistaImporta } from './VistaImporta';

vi.mock('react', async (originale) => {
  const react = await originale<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(iscrivi: (f: () => void) => () => void, leggi: () => T, lato?: () => T) =>
      react.useSyncExternalStore(iscrivi, leggi, lato ?? leggi),
  };
});

const niente = () => {};
const disegna = (fase: FaseImporto) => renderToStaticMarkup(
  <VistaImporta fase={fase} onIndietro={niente} onFile={niente} onConferma={niente} onRiprova={niente}
    onAnnulla={niente} onCoda={niente} />,
);

const anteprima: Anteprima = {
  stagione: '2026-27',
  entrano: [{ riga: 2, testo: 'Nina Zeta · Direttore generale · Ics', motivo: 'Persona nuova.', proposta: {} as never }],
  presenti: [], inCoda: [],
  dubbi: [{ riga: 3, testo: 'Aldo Alfa · DS · Ics', motivo: 'Il ruolo è occupato da Bruno Beta: serve prima un’uscita.' }],
  scartate: [], ignorate: [], celleScartate: 7,
};

describe('vista', () => {
  it('scelta del file, con l’errore se c’è', () => {
    const html = disegna({ tipo: 'scelta', errore: 'Nel file manca il foglio «Incarichi».' });
    expect(html).toContain('type="file"');
    expect(html).toContain('accept=".xlsx,.csv');
    expect(html).toMatch(/role="alert">Nel file manca il foglio/);
    expect(html).toContain('non viene caricato da nessuna parte');
  });

  it('anteprima: le categorie con i numeri, gli elenchi da aprire e solo il numero delle celle vietate', () => {
    const html = disegna({ tipo: 'anteprima', nomeFile: 'prova.csv', anteprima });
    for (const testo of ['Entrano in coda', 'Già presenti', 'Già in coda', 'Dubbi', 'Scartate', 'Ignorate (Non trovato)',
      'Celle vietate scartate', 'Riga 3', 'serve prima un’uscita', 'Metti in coda 1 proposta']) expect(html).toContain(testo);
    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html).toMatch(/Celle vietate scartate<\/span><span class="numero">7</);
    expect(disegna({ tipo: 'anteprima', nomeFile: 'a.csv', anteprima: { ...anteprima, entrano: [] } })).not.toContain('Metti in coda');
  });

  it('attese, interruzione e fine', () => {
    expect(disegna({ tipo: 'lettura', nomeFile: 'a.csv' })).toContain('aria-busy="true"');
    expect(disegna({ tipo: 'scrittura', scritte: 200, totale: 600 })).toContain('200 di 600');
    const rotta = disegna({ tipo: 'interrotta', scritte: 200, totale: 600, errore: 'Non riesco a collegarmi.' });
    expect(rotta).toContain('Entrate in coda: 200 di 600');
    expect(rotta).toContain('Riprova');
    const fatto = disegna({ tipo: 'fatto', scritte: 12, saltate: 0 });
    expect(fatto).toContain('12 proposte in coda');
    expect(fatto).toContain('Vai alla coda');
  });
});

describe('nell’app', () => {
  const account: DatiAccount = { email: 'prova', esci: niente, leggiRuolo: async () => 'admin' };

  async function nellApp(percorso: string, ruolo: 'admin' | 'collaboratore' | undefined, conAccesso = true) {
    const coda = new StatoCoda(new CodaInMemoria({ catalogo: catalogoDiProva(), proposte: [], puoDecidere: ruolo === 'admin' }));
    if (ruolo) await coda.impostaRuolo(ruolo);
    const albero = (
      <DataProvider service={new DemoDataService()}>
        <MemoryRouter initialEntries={[percorso]}><App /></MemoryRouter>
      </DataProvider>
    );
    return renderToStaticMarkup(conAccesso
      ? <AccountContext.Provider value={account}><CodaContext.Provider value={coda}>{albero}</CodaContext.Provider></AccountContext.Provider>
      : albero);
  }

  it('/importa: l’Admin vede la schermata, il Collaboratore «Non hai accesso»', async () => {
    expect(await nellApp('/importa', 'admin')).toContain('<h1 class="titolo">Importa da file</h1>');
    const collaboratore = await nellApp('/importa', 'collaboratore');
    expect(collaboratore).toContain(TESTO_NON_ABILITATO);
    expect(collaboratore).not.toContain('type="file"');
    const incerto = await nellApp('/importa', undefined);
    expect(incerto).not.toContain(TESTO_NON_ABILITATO);
    expect(incerto).not.toContain('type="file"');
  });

  it('nella demo la rotta non c’è', async () => {
    expect(await nellApp('/importa', 'admin', false)).not.toContain('Importa da file');
  });

  it('il tasto «Importa da file» sta nell’intestazione della coda, che vede solo un Admin', async () => {
    expect(await nellApp('/da-approvare', 'admin')).toContain('>Importa da file</button>');
    expect(await nellApp('/da-approvare', 'collaboratore')).not.toContain('Importa da file');
    const senza = renderToStaticMarkup(
      <VistaCoda stato={{ ruolo: 'admin', filtro: 'in-attesa', caricamento: false, occupate: new Set(), errori: {} }}
        onIndietro={niente} onFiltro={niente} onRiprova={niente} onApprova={niente} onScarta={niente} onConferma={niente} />,
    );
    expect(senza).not.toContain('Importa da file');
  });
});
