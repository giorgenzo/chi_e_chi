// La schermata «Aggiungi a mano», il tasto nella coda e la rotta. Disegno senza browser: i tocchi si provano sul
// telefono, la logica in bozza.test.ts e StatoManuale.test.ts.
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AccountContext, type DatiAccount } from '../auth/contestoAccount';
import { catalogoDiProva } from '../coda/catalogoDiProva';
import { CodaInMemoria } from '../coda/codaInMemoria';
import { CodaContext } from '../coda/contesto';
import { StatoCoda } from '../coda/StatoCoda';
import { TESTO_NON_ABILITATO } from '../coda/VistaCoda';
import { DataProvider } from '../data/dati';
import { DemoDataService } from '../data/DemoDataService';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import { bozzaVuota, passiPer, valuta, type Bozza, type Passo } from './bozza';
import { preparaCatalogo } from './catalogo';
import { VistaAggiungi, VistaAttesa, VistaFatto } from './VistaAggiungi';

vi.mock('react', async (originale) => {
  const react = await originale<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(iscrivi: (f: () => void) => () => void, leggi: () => T, lato?: () => T) =>
      react.useSyncExternalStore(iscrivi, leggi, lato ?? leggi),
  };
});

const niente = () => {};
const x = preparaCatalogo(righeDaiJson(), []);

function disegna(passo: Passo, b: Partial<Bozza>) {
  const bozza = { ...bozzaVuota(), ...b };
  return renderToStaticMarkup(
    <VistaAggiungi bozza={bozza} catalogo={x} v={valuta(bozza, x)} passo={passiPer(bozza.tipo).indexOf(passo)}
      onCambia={niente} onTipo={niente} onAvanti={niente} onUscita={niente} onInvia={niente} onIndietro={niente} />,
  );
}

const NUOVO: Partial<Bozza> = {
  tipo: 'nuovo-incarico', clubId: 'atalanta', ruoloId: 'direttore-generale', nuova: true, nome: 'Leonardo',
  cognome: 'Bressanelli', fonteTipo: 'articolo', fonteUrl: 'https://www.giornale-esempio.it/a', attendibilita: 'media',
};

describe('i passi', () => {
  it('i quattro tipi', () => {
    const html = disegna('tipo', {});
    for (const testo of ['Nuovo incarico', 'Uscita', 'Ruolo vacante', 'Cambio di ruolo']) expect(html).toContain(testo);
  });

  it('ruolo occupato: avviso, scorciatoia all’uscita e «Avanti» fermo', () => {
    const html = disegna('dove', { ...NUOVO, clubId: 'monza', ruoloId: 'allenatore' });
    expect(html).toContain('proponi prima l’uscita');
    expect(html).toContain('Proponi l’uscita di Silvia Galbiati');
    expect(html).toMatch(/type="submit"[^>]*disabled=""[^>]*>Avanti/);
  });

  it('la squadra seguita compare solo nei ruoli che la prevedono', () => {
    expect(disegna('dove', NUOVO)).not.toContain('Squadra seguita');
    expect(disegna('dove', { ...NUOVO, ruoloId: 'scouting-settore-giovanile' })).toContain('Squadra seguita');
  });

  it('uscita: i titolari del club con nome e ruolo, senza id a video', () => {
    const html = disegna('persona', { tipo: 'uscita', clubId: 'monza' });
    expect(html).toContain('Silvia Galbiati');
    expect(html).toContain('Allenatore prima squadra');
    expect(html).not.toContain('inc-0105');
  });

  it('tastiera giusta per ogni campo', () => {
    expect(disegna('date', NUOVO)).toContain('type="date"');
    expect(disegna('date', NUOVO)).toContain('resta vuota');
    expect(disegna('fonte', NUOVO)).toMatch(/type="url"[^>]*inputMode="url"/);
    expect(disegna('dove', { tipo: 'uscita' })).toContain('type="search"');
  });

  it('riepilogo: prima e dopo in parole, la fonte e «Metti in coda»', () => {
    const html = disegna('riepilogo', NUOVO);
    for (const testo of ['Prima', 'Nessun titolare', 'Dopo', 'Leonardo Bressanelli', 'Direttore generale · Atalanta',
      'Data di inizio non indicata', 'Articolo · giornale-esempio.it', 'Attendibilità: Media', 'Metti in coda']) {
      expect(html).toContain(testo);
    }
    expect(html).not.toContain('disabled=""');
  });

  it('attesa, errore di lettura e fine', () => {
    expect(renderToStaticMarkup(<VistaAttesa onRiprova={niente} onIndietro={niente} />)).toContain('aria-busy="true"');
    expect(renderToStaticMarkup(<VistaAttesa errore="Non riesco a collegarmi." onRiprova={niente} onIndietro={niente} />))
      .toContain('Riprova');
    const fatto = renderToStaticMarkup(<VistaFatto onCoda={niente} onAltra={niente} onIndietro={niente} />);
    for (const testo of ['Proposta in coda', 'Vai alla coda', 'Aggiungine un’altra']) expect(fatto).toContain(testo);
  });
});

describe('nell’app', () => {
  const account: DatiAccount = { email: 'prova', esci: niente, leggiRuolo: async () => 'admin' };

  async function nellApp(percorso: string, ruolo: 'admin' | 'collaboratore' | undefined, conAccesso = true) {
    const servizio = new CodaInMemoria({ catalogo: catalogoDiProva(), proposte: [], puoDecidere: ruolo === 'admin' });
    const coda = new StatoCoda(servizio);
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

  it('/aggiungi: l’Admin vede il modulo, il Collaboratore «Non hai accesso»', async () => {
    expect(await nellApp('/aggiungi', 'admin')).toContain('<h1 class="titolo">Aggiungi a mano</h1>');
    const collaboratore = await nellApp('/aggiungi', 'collaboratore');
    expect(collaboratore).toContain(TESTO_NON_ABILITATO);
    expect(collaboratore).not.toContain('Aggiungi a mano');
    const incerto = await nellApp('/aggiungi', undefined);
    expect(incerto).not.toContain(TESTO_NON_ABILITATO);
    expect(incerto).not.toContain('Aggiungi a mano');
  });

  it('nella demo la rotta non c’è', async () => {
    expect(await nellApp('/aggiungi', 'admin', false)).not.toContain('Aggiungi a mano');
  });

  it('«Aggiungi a mano» sta accanto a «Importa da file», solo per gli Admin', async () => {
    const admin = await nellApp('/da-approvare', 'admin');
    expect(admin).toContain('>Aggiungi a mano</button>');
    expect(admin).toContain('>Importa da file</button>');
    expect(await nellApp('/da-approvare', 'collaboratore')).not.toContain('Aggiungi a mano');
  });
});
