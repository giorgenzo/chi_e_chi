import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from '../data/caricaDemo';
import { collegamentoFonte } from './collegamentoFonte';

describe('link di una fonte', () => {
  it('un indirizzo web http(s) si apre', () => {
    expect(collegamentoFonte('https://notizie.prova-sito.it/articolo')).toEqual({ tipo: 'apribile', url: 'https://notizie.prova-sito.it/articolo' });
    expect(collegamentoFonte('HTTP://prova-sito.it/a').tipo).toBe('apribile');
  });

  it('gli indirizzi inventati non si aprono, anche se scritti con https', () => {
    for (const i of ['atalanta.example/societa/organigramma', 'https://atalanta.example/a', 'https://example.com/a', 'https://sito.test/a']) {
      expect(collegamentoFonte(i), i).toEqual({ tipo: 'finto' });
    }
  });

  it('ciò che non è un indirizzo web http(s) non ha link', () => {
    for (const i of ['prova-sito.it/a', 'ftp://prova-sito.it/a', 'javascript:alert(1)', 'Giornale di prova, pagina 3', 'https://a@intranet/pagina', '']) {
      expect(collegamentoFonte(i).tipo, i).toBe('nessuno');
    }
  });

  it('con i dati della demo nessuna fonte è apribile', () => {
    for (const f of caricaDatiDemo().fonti) expect(collegamentoFonte(f.indirizzo).tipo, f.id).toBe('finto');
  });
});
