// La schermata «Da approvare», l'ingresso e la rotta: cosa mostrano e cosa no. Disegno senza browser:
// controlla la struttura; i tocchi si provano sul telefono (e la logica in StatoCoda.test.ts).
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AccountContext, type DatiAccount } from '../auth/contestoAccount';
import { DataProvider } from '../data/dati';
import { DemoDataService } from '../data/DemoDataService';
import { catalogoDiProva, proposta } from './catalogoDiProva';
import { CodaInMemoria } from './codaInMemoria';
import { CodaContext } from './contesto';
import { VistaIngresso } from './IngressoDaApprovare';
import { StatoCoda, type StatoVista } from './StatoCoda';
import type { Proposta } from './tipi';
import { TESTO_NON_ABILITATO, VistaCoda, VistaNonAbilitato } from './VistaCoda';

// Come in App.test.tsx: il disegno «lato server» chiede lo snapshot che dati.tsx non dà.
vi.mock('react', async (originale) => {
  const react = await originale<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(iscrivi: (f: () => void) => () => void, leggi: () => T, lato?: () => T) =>
      react.useSyncExternalStore(iscrivi, leggi, lato ?? leggi),
  };
});

const niente = () => {};
const ORA = new Date('2026-12-13T12:00:00Z');

const nuovo = (id: string, altro: Partial<Proposta> = {}, dopo: object = {}) =>
  proposta(id, {
    tipo: 'nuovo-incarico', prima: null,
    dopo: { persona: { nome: 'Nina', cognome: 'Zeta', nazionalita: 'Italia' }, clubId: 'y', ruoloId: 'direttore-generale', dalla: '2026-27', inizio: '2026-12-05', ...dopo },
  }, altro);

async function disegna(proposte: Proposta[], parziale: Partial<StatoVista> = {}) {
  const servizio = new CodaInMemoria({ catalogo: catalogoDiProva(), proposte, utenteId: 'utente-1', oggi: '2026-12-13' });
  const dati = await servizio.leggi();
  const stato: StatoVista = {
    ruolo: 'admin', filtro: 'in-attesa', dati, caricamento: false, occupate: new Set(), errori: {}, ...parziale,
  };
  return renderToStaticMarkup(
    <VistaCoda stato={stato} ora={ORA} onIndietro={niente} onFiltro={niente} onRiprova={niente}
      onApprova={niente} onScarta={niente} onConferma={niente} />,
  );
}

describe('elenco', () => {
  it('ogni proposta dice tipo, prima → dopo con nomi (non id), fonte, attendibilità, chi l’ha creata e quando', async () => {
    const html = await disegna([
      proposta('u1', { tipo: 'uscita', prima: { incaricoId: 'i-ds-x' }, dopo: { fine: '2026-12-10' } }, { creataIl: '2026-12-12T09:00:00Z' }),
      nuovo('n1', { creataDa: 'altro-admin', creataIl: '2026-12-10T09:00:00Z', fonte: { tipo: 'sito-ufficiale', nome: 'Sito ufficiale Ics', url: 'ics.example' }, attendibilita: 'media' }),
    ]);
    expect(html).toContain('<h1 class="titolo">Da approvare</h1>');
    // Più recenti prima.
    expect(html.indexOf('Uscita')).toBeLessThan(html.indexOf('Nuovo incarico'));
    // Nomi, non id.
    for (const testo of ['Bruno Beta', 'Direttore sportivo · Ics', 'Nina Zeta', 'Direttore generale · Ipsilon', 'Persona nuova · Italia', 'Dal 05/12/2026', 'Il 10/12/2026']) {
      expect(html).toContain(testo);
    }
    expect(html).not.toMatch(/i-ds-x|direttore-generale|>y</);
    // Prima e dopo.
    expect(html).toMatch(/Prima[\s\S]*Dopo/);
    // Fonte, attendibilità, chi e quando.
    expect(html).toContain('Sito ufficiale · Sito ufficiale Ics');
    expect(html).toContain('attendibilita media');
    expect(html).toContain('attendibilita alta');
    expect(html).toContain('Creata da te · ieri');
    expect(html).toContain('Creata da un altro Admin · 3 giorni fa');
  });

  it('una persona già nel catalogo si vede col nome, in tutti i tipi di proposta', async () => {
    const html = await disegna([
      nuovo('n1', {}, { persona: { id: 'a' } }),
      proposta('c1', { tipo: 'cambio-ruolo', prima: { incaricoId: 'i-ds-x' }, dopo: { ruoloId: 'direttore-generale', dalla: '2026-27', inizio: '2026-12-02' } }),
      proposta('v1', { tipo: 'ruolo-vacante', prima: { incaricoId: 'i-all-x' }, dopo: { clubId: 'x', ruoloId: 'allenatore', stagione: '2026-27', dal: '2026-12-10', nota: 'Esonero' } }),
    ]);
    for (const testo of ['Aldo Alfa', 'Bruno Beta', 'Carlo Gamma', 'Cambio di ruolo', 'Ruolo vacante', 'Esonero', 'Allenatore prima squadra · Ics']) {
      expect(html).toContain(testo);
    }
    expect(html).not.toMatch(/>a<|>b<|>c</);
  });

  it('la Conferma interna si vede bene', async () => {
    const html = await disegna([nuovo('n1', { fonte: { tipo: 'conferma-interna', nome: 'Conferma interna del team' } })]);
    expect(html).toContain('Conferma interna · Conferma interna del team');
    expect(html).toContain('<span class="coda-conferma">Conferma interna</span>');
    const senza = await disegna([nuovo('n1')]);
    expect(senza).not.toContain('coda-conferma');
  });

  it('«Da verificare»: al posto di Approva c’è «Conferma come…»', async () => {
    const html = await disegna([nuovo('n1', { attendibilita: 'da-verificare' })]);
    expect(html).toContain('attendibilita da-verificare');
    expect(html).toContain('Conferma come…');
    expect(html).not.toMatch(/>Approva</);
    expect(html).toMatch(/>Scarta</);
    const alta = await disegna([nuovo('n1')]);
    expect(alta).toMatch(/>Approva</);
    expect(alta).not.toContain('Conferma come…');
  });

  it('il filtro «Decise» mostra l’esito e la nota, senza tasti', async () => {
    const html = await disegna([
      nuovo('n1', { stato: 'approvata', decisaIl: '2026-12-12T08:00:00Z', nota: 'Visto il comunicato' }),
      nuovo('n2'),
    ], { filtro: 'decise' });
    expect(html).toContain('Approvata il 12/12/2026');
    expect(html).toContain('Nota: Visto il comunicato');
    expect(html).not.toMatch(/>Approva</);
    expect(html).not.toMatch(/>Scarta</);
    expect(html).toContain('In attesa · 1');
    expect(html).toContain('Decise · 1');
    expect(html).toMatch(/aria-pressed="true">Decise/);
  });

  it('stati vuoti, caricamento, errori', async () => {
    expect(await disegna([])).toContain('Nessuna proposta in attesa.');
    expect(await disegna([], { filtro: 'decise' })).toContain('Nessuna proposta decisa.');
    expect(await disegna([nuovo('n1')], { errori: { n1: 'Il ruolo è già occupato: proponi prima l’uscita.' } }))
      .toMatch(/role="alert">Il ruolo è già occupato: proponi prima l’uscita\./);
    const errore = renderToStaticMarkup(
      <VistaCoda stato={{ ruolo: 'admin', filtro: 'in-attesa', caricamento: false, occupate: new Set(), errori: {}, erroreLettura: 'Non riesco a collegarmi. Controlla la connessione e riprova.' }}
        onIndietro={niente} onFiltro={niente} onRiprova={niente} onApprova={niente} onScarta={niente} onConferma={niente} />,
    );
    expect(errore).toContain('Non riesco a collegarmi');
    expect(errore).toContain('Riprova');
    const carico = renderToStaticMarkup(
      <VistaCoda stato={{ ruolo: 'admin', filtro: 'in-attesa', caricamento: true, occupate: new Set(), errori: {} }}
        onIndietro={niente} onFiltro={niente} onRiprova={niente} onApprova={niente} onScarta={niente} onConferma={niente} />,
    );
    expect(carico).toContain('aria-busy="true"');
  });

  it('una proposta illeggibile si vede, con il perché, e si può solo scartare; mai testi tecnici', async () => {
    const rotta: Proposta = { ...nuovo('n1'), contenuto: undefined, problemi: ['Manca la persona.'] };
    const html = await disegna([rotta]);
    expect(html).toContain('Proposta non leggibile');
    expect(html).toContain('Manca la persona.');
    expect(html).toContain('Si può solo scartare.');
    expect(html).toMatch(/>Scarta</);
    expect(html).toMatch(/disabled[^>]*>Conferma come…|disabled[^>]*>Approva/);
  });

  it('mentre una richiesta è in corso i tasti stanno fermi', async () => {
    const html = await disegna([nuovo('n1')], { occupate: new Set(['n1']) });
    expect(html.match(/<button[^>]*disabled[^>]*>(Scarta|Approva)</g)).toHaveLength(2);
  });

  it('niente nome dell’app a schermo (i recapiti li esclude già nessunRecapito.test.ts su tutto il codice)', async () => {
    const html = await disegna([nuovo('n1')]);
    expect(html).not.toMatch(/Chi\s*è\s*Chi/i);
  });
});

describe('Collaboratore', () => {
  it('«Non hai accesso»', () => {
    const html = renderToStaticMarkup(<VistaNonAbilitato onIndietro={niente} />);
    expect(html).toContain(TESTO_NON_ABILITATO);
    expect(html).not.toContain('Da approvare');
  });
});

describe('ingresso', () => {
  it('con il numero delle proposte in attesa; senza, solo l’icona', () => {
    const con = renderToStaticMarkup(<VistaIngresso inAttesa={7} onApri={niente} />);
    expect(con).toContain('aria-label="Da approvare, 7 in attesa"');
    expect(con).toContain('>7<');
    const senza = renderToStaticMarkup(<VistaIngresso inAttesa={0} onApri={niente} />);
    expect(senza).toContain('aria-label="Da approvare"');
    expect(senza).not.toContain('ingresso-coda-numero');
    expect(renderToStaticMarkup(<VistaIngresso inAttesa={250} onApri={niente} />)).toContain('99+');
  });
});

// ---------------------------------------------------------------------------
// Nell'app: l'ingresso e la rotta, per Admin, Collaboratore e demo
// ---------------------------------------------------------------------------

const account: DatiAccount = { email: 'prova', esci: niente, leggiRuolo: async () => 'admin' };

async function nellApp(percorso: string, ruolo: 'admin' | 'collaboratore' | null | undefined, conAccesso = true) {
  const servizio = new CodaInMemoria({
    catalogo: catalogoDiProva(), proposte: [nuovo('n1'), nuovo('n2')], utenteId: 'utente-1', oggi: '2026-12-13', puoDecidere: ruolo === 'admin',
  });
  const coda = new StatoCoda(servizio);
  if (ruolo !== undefined) await coda.impostaRuolo(ruolo);
  const albero = (
    <DataProvider service={new DemoDataService()}>
      <MemoryRouter initialEntries={[percorso]}><App /></MemoryRouter>
    </DataProvider>
  );
  return renderToStaticMarkup(
    conAccesso
      ? <AccountContext.Provider value={account}><CodaContext.Provider value={coda}>{albero}</CodaContext.Provider></AccountContext.Provider>
      : albero,
  );
}

describe('nell’app', () => {
  it.each(['/', '/novita'])('%s: l’Admin vede l’ingresso, con il numero', async (percorso) => {
    const html = await nellApp(percorso, 'admin');
    expect(html).toContain('aria-label="Da approvare, 2 in attesa"');
    expect(html).toContain('aria-label="Account"');
  });

  it('il Collaboratore non vede l’ingresso (resta quello dell’Account)', async () => {
    const html = await nellApp('/', 'collaboratore');
    expect(html).not.toContain('ingresso-coda');
    expect(html).not.toContain('Da approvare');
    expect(html).toContain('aria-label="Account"');
  });

  it('finché non si sa il ruolo, o se non si è riusciti a leggerlo, l’ingresso non c’è', async () => {
    expect(await nellApp('/', undefined)).not.toContain('ingresso-coda');
    expect(await nellApp('/', null)).not.toContain('ingresso-coda');
  });

  it('l’ingresso c’è solo nelle due sezioni, non nelle altre schermate', async () => {
    expect(await nellApp('/account', 'admin')).not.toContain('ingresso-coda');
    expect(await nellApp('/persona/p-0001', 'admin')).not.toContain('ingresso-coda');
  });

  it('nella demo (senza accesso) non c’è né l’ingresso né la rotta', async () => {
    const html = await nellApp('/', 'admin', false);
    expect(html).not.toContain('ingresso-coda');
    expect(html).not.toContain('Da approvare');
    expect(html).toContain('aria-label="Sezioni"');
  });

  it('la rotta /da-approvare: l’Admin vede la coda, il Collaboratore «Non hai accesso»', async () => {
    const admin = await nellApp('/da-approvare', 'admin');
    expect(admin).toContain('<h1 class="titolo">Da approvare</h1>');
    expect(admin).not.toContain(TESTO_NON_ABILITATO);
    expect(admin).not.toContain('aria-label="Sezioni"');
    const collaboratore = await nellApp('/da-approvare', 'collaboratore');
    expect(collaboratore).toContain(TESTO_NON_ABILITATO);
    expect(collaboratore).not.toContain('<h1 class="titolo">Da approvare</h1>');
    // Il ruolo non è ancora noto: né la coda né il rifiuto.
    const incerto = await nellApp('/da-approvare', undefined);
    expect(incerto).not.toContain(TESTO_NON_ABILITATO);
    expect(incerto).not.toContain('<h1 class="titolo">Da approvare</h1>');
  });
});
