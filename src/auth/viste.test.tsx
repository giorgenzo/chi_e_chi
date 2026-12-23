// Le schermate di accesso e di Account, disegnate senza browser: cosa mostrano e cosa non devono mostrare.
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { DataProvider } from '../data/dati';
import { DemoDataService } from '../data/DemoDataService';
import { VistaAccesso } from './Accesso';
import { Account, TESTO_SESSIONE_UNICA, VistaAccount } from './Account';
import { chiaveAGruppi, qrSicuro, VistaAttivazione } from './Attiva2FA';
import { AccountContext, ruoloDaRighe, type DatiAccount } from './contestoAccount';
import { VistaVerifica } from './Verifica2FA';
import { indirizzo } from './clienteFinto';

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
const VIETATI = /registr|dimenticat|recuper|ricordami|magic|google|apple|facebook/i;

describe('Accesso', () => {
  const html = (p: Partial<Parameters<typeof VistaAccesso>[0]> = {}) => renderToStaticMarkup(
    <VistaAccesso email="" password="" onEmail={niente} onPassword={niente} onInvia={niente} {...p} />,
  );

  it('ha email e password, con i suggerimenti giusti per il telefono e il gestore delle password', () => {
    const h = html();
    expect(h).toContain('type="email"');
    expect(h).toContain('autoComplete="username"');
    expect(h).toContain('type="password"');
    expect(h).toContain('autoComplete="current-password"');
    expect(h).toContain('<label');
  });

  it('niente registrazione, niente «password dimenticata», niente «ricordami», niente accessi esterni', () => {
    expect(html()).not.toMatch(VIETATI);
  });

  it('non mostra il nome dell’app', () => {
    expect(html()).not.toMatch(/Chi\s*è\s*Chi/i);
  });

  it('il tasto resta spento finché mancano email o password, e mostra l’errore senza dire quale dei due è sbagliato', () => {
    expect(html()).toMatch(/<button[^>]*disabled[^>]*>Accedi/);
    expect(html({ email: indirizzo('a'), password: 'x' })).not.toMatch(/<button[^>]*disabled/);
    const h = html({ email: indirizzo('a'), password: 'x', errore: 'Email o password non corretti.' });
    expect(h).toContain('role="alert"');
    expect(h).toContain('Email o password non corretti.');
    expect(h).not.toMatch(/solo la password|solo l.email/i);
  });
});

describe('Attivazione e verifica 2FA', () => {
  const att = { fattoreId: 'f1', qr: 'data:image/svg+xml;utf-8,<svg/>', chiave: 'ABCDEFGHJKLMNPQR' };
  const vista = (p: Partial<Parameters<typeof VistaAttivazione>[0]> = {}) => renderToStaticMarkup(
    <VistaAttivazione attivazione={att} codice="" onCodice={niente} onInvia={niente} onCopia={niente} onEsci={niente} {...p} />,
  );

  it('mostra QR, chiave da copiare e campo del codice a 6 cifre', () => {
    const h = vista();
    expect(h).toContain('<img');
    expect(h).toContain('data:image/svg+xml');
    expect(h).toContain('ABCD EFGH JKLM NPQR');
    expect(h).toContain('>Copia<');
    expect(h).toContain('inputMode="numeric"');
    expect(h).toContain('autoComplete="one-time-code"');
    expect(h).toContain('>Esci<');
  });

  it('prima che l’attivazione sia pronta non c’è QR e non si può confermare', () => {
    const h = vista({ attivazione: undefined });
    expect(h).not.toContain('<img');
    expect(h).toContain('Preparo il codice');
    expect(h).toMatch(/<button[^>]*disabled[^>]*>Attiva/);
  });

  it('il QR si mostra solo se è un’immagine SVG; la chiave si legge a gruppi', () => {
    expect(qrSicuro('data:image/svg+xml;utf-8,<svg/>')).toBeDefined();
    expect(qrSicuro('https://esempio.test/x.svg')).toBeUndefined();
    expect(qrSicuro('javascript:alert(1)')).toBeUndefined();
    expect(chiaveAGruppi('ABCDEFGHJK')).toBe('ABCD EFGH JK');
  });

  it('la verifica chiede solo il codice e ha Esci', () => {
    const h = renderToStaticMarkup(<VistaVerifica codice="" onCodice={niente} onInvia={niente} onEsci={niente} />);
    expect(h).toContain('Verifica in due passaggi');
    expect(h).toContain('inputMode="numeric"');
    expect(h).not.toContain('type="password"');
    expect(h).toContain('>Esci<');
    expect(h).not.toMatch(VIETATI);
  });
});

describe('Account', () => {
  it('mostra email, ruolo, Esci e la riga sulla sessione unica, e nient’altro', () => {
    const h = renderToStaticMarkup(
      <VistaAccount email={indirizzo('persona')} ruolo="collaboratore" onEsci={niente} onIndietro={niente} />,
    );
    expect(h).toContain(indirizzo('persona'));
    expect(h).toContain('Collaboratore');
    expect(h).toContain('>Esci<');
    expect(h).toContain(TESTO_SESSIONE_UNICA);
    expect(TESTO_SESSIONE_UNICA).toBe('Sessione unica: si attiva con il piano a pagamento, non ancora attiva.');
    expect(h).not.toMatch(/cambia password|elimina|registro|utenti/i);
  });

  it('il ruolo si legge dalla riga attiva di `membri`', () => {
    expect(ruoloDaRighe([{ ruolo: 'admin', stato: 'attivo' }])).toBe('admin');
    expect(ruoloDaRighe([{ ruolo: 'collaboratore', stato: 'attivo' }])).toBe('collaboratore');
    expect(ruoloDaRighe([{ ruolo: 'admin', stato: 'revocato' }])).toBeUndefined();
    expect(ruoloDaRighe([])).toBeUndefined();
    expect(ruoloDaRighe(null)).toBeUndefined();
  });
});

describe('rotta /account e punto d’ingresso: solo con l’accesso', () => {
  const conto: DatiAccount = { email: indirizzo('persona'), esci: niente, leggiRuolo: async () => 'admin' };
  const apri = (percorso: string, account: DatiAccount | null) => renderToStaticMarkup(
    <DataProvider service={new DemoDataService()}>
      <AccountContext.Provider value={account}>
        <MemoryRouter initialEntries={[percorso]}><App /></MemoryRouter>
      </AccountContext.Provider>
    </DataProvider>,
  );

  it('con l’accesso, nelle due sezioni c’è l’icona dell’Account', () => {
    expect(apri('/', conto)).toContain('aria-label="Account"');
    expect(apri('/novita', conto)).toContain('aria-label="Account"');
  });

  it('nelle altre schermate l’icona non c’è', () => {
    expect(apri('/club/lugano', conto)).not.toContain('aria-label="Account"');
  });

  it('la demo (senza accesso) non ha l’icona, e la barra resta quella di oggi', () => {
    const h = apri('/', null);
    expect(h).not.toContain('aria-label="Account"');
    expect(h).toContain('aria-label="Sezioni"');
  });

  it('con l’accesso la rotta /account si apre; senza, no', () => {
    expect(apri('/account', conto)).toContain('<h1 class="titolo">Account</h1>');
    expect(apri('/account', null)).not.toContain('<h1 class="titolo">Account</h1>');
  });

  it('`Account` fuori dall’accesso non disegna niente', () => {
    expect(renderToStaticMarkup(<MemoryRouter><Account /></MemoryRouter>)).toBe('');
  });
});
