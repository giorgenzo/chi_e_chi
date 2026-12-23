// Cache e stati d'errore di dati.tsx: cosa succede quando una lettura riesce, fallisce o arriva dopo un cambio di utente.
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoDataService } from './DemoDataService';
import { classificaErrore, datiPronti, invalidaDati, problemaDati, registraLettura } from './dati';
import { clientFinto } from './supabase/clientFinto';
import { ErroreDati, ErroreNonAbilitato } from './supabase/errori';
import { leggiTutto } from './supabase/lettura';
import { righeDaiJson } from './supabase/righeDiProva';
import { StatoProblemaDati } from '../auth/StatoProblemaDati';

/** Lascia passare le promesse già pronte. */
const dopo = () => new Promise((ok) => setTimeout(ok, 0));

beforeEach(() => invalidaDati());

describe('lettura nella cache', () => {
  it('un risultato arrivato resta nella cache e avvisa chi aspetta', async () => {
    const avviso = vi.fn();
    registraLettura('chiave:a', Promise.resolve(42), avviso);
    await dopo();
    expect(datiPronti('chiave:a')).toBe(true);
    expect(avviso).toHaveBeenCalledOnce();
    expect(problemaDati()).toBeUndefined();
  });

  it('`invalidaDati` svuota la cache', async () => {
    registraLettura('chiave:a', Promise.resolve(1));
    await dopo();
    invalidaDati();
    expect(datiPronti('chiave:a')).toBe(false);
  });

  it('una lettura partita prima di un cambio di utente non scrive i suoi dati nella cache del nuovo', async () => {
    let arriva!: (v: string) => void;
    const lenta = new Promise<string>((ok) => { arriva = ok; });
    const avviso = vi.fn();
    registraLettura('profilo:p-1', lenta, avviso);
    invalidaDati(); // uscita o cambio di utente
    arriva('dato del primo utente');
    await dopo();
    expect(datiPronti('profilo:p-1')).toBe(false);
    expect(avviso).not.toHaveBeenCalled();
  });

  it('nemmeno un errore della lettura vecchia disturba il nuovo utente', async () => {
    let fallisci!: (e: Error) => void;
    const lenta = new Promise<string>((_, no) => { fallisci = no; });
    registraLettura('x', lenta);
    invalidaDati();
    fallisci(new Error('rete'));
    await dopo();
    expect(problemaDati()).toBeUndefined();
  });
});

describe('errori di lettura', () => {
  it('una lettura fallita è «Non riesco a caricare i dati»', async () => {
    registraLettura('x', Promise.reject(new ErroreDati('Lettura fallita (club): rete')));
    await dopo();
    expect(problemaDati()).toBe('errore');
    expect(datiPronti('x')).toBe(false);
  });

  it('qualunque errore, anche non nostro, è un guasto e non lascia la schermata in caricamento per sempre', async () => {
    registraLettura('x', Promise.reject(new TypeError('Failed to fetch')));
    await dopo();
    expect(problemaDati()).toBe('errore');
  });

  it('un utente senza organizzazioni, dal servizio vero, è «Account non abilitato»', async () => {
    const senza = clientFinto({ ...righeDaiJson(), organizzazioni: [] });
    const lettura = leggiTutto(senza);
    await expect(lettura).rejects.toBeInstanceOf(ErroreNonAbilitato);
    registraLettura('x', leggiTutto(senza));
    await dopo();
    expect(problemaDati()).toBe('non-abilitato');
  });

  it('un guasto del database non è «Account non abilitato»', async () => {
    const guasto = clientFinto(righeDaiJson(), { errore: () => ({ message: 'boom' }) });
    registraLettura('x', leggiTutto(guasto));
    await dopo();
    expect(problemaDati()).toBe('errore');
    expect(classificaErrore(new ErroreDati('altro'))).toBe('errore');
    expect(classificaErrore(new ErroreNonAbilitato())).toBe('non-abilitato');
  });

  it('Riprova (`invalidaDati`) toglie il messaggio e si rilegge', async () => {
    registraLettura('x', Promise.reject(new Error('rete')));
    await dopo();
    expect(problemaDati()).toBe('errore');
    invalidaDati();
    expect(problemaDati()).toBeUndefined();
    registraLettura('x', Promise.resolve('ok'));
    await dopo();
    expect(datiPronti('x')).toBe(true);
  });

  it('la demo non ha mai errori', async () => {
    registraLettura('paesi', new DemoDataService().paesi());
    await dopo();
    expect(problemaDati()).toBeUndefined();
    expect(datiPronti('paesi')).toBe(true);
  });
});

describe('messaggi a schermo', () => {
  const html = (p: 'errore' | 'non-abilitato', esci = true) =>
    renderToStaticMarkup(<StatoProblemaDati problema={p} onRiprova={() => {}} onEsci={esci ? () => {} : undefined} />);

  it('«Non riesco a caricare i dati» ha Riprova ed Esci', () => {
    const h = html('errore');
    expect(h).toContain('Non riesco a caricare i dati');
    expect(h).toContain('>Riprova<');
    expect(h).toContain('>Esci<');
  });

  it('«Account non abilitato» ha Esci', () => {
    const h = html('non-abilitato');
    expect(h).toContain('Account non abilitato');
    expect(h).toContain('>Esci<');
  });

  it('senza accesso (demo) non c’è Esci', () => {
    expect(html('errore', false)).not.toContain('>Esci<');
  });
});
