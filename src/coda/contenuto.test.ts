// Il contenuto delle proposte: la forma di ogni tipo, e cosa si rifiuta.
import { describe, expect, it } from 'vitest';
import { dataValida, leggiContenuto, leggiFonte, leggiProposta } from './contenuto';
import type { RigaProposta } from './tipi';

describe('dataValida', () => {
  it('accetta solo giorni che esistono, scritti AAAA-MM-GG', () => {
    expect(dataValida('2026-12-13')).toBe(true);
    expect(dataValida('2028-02-29')).toBe(true);
    for (const x of ['2026-02-30', '2026-13-01', '13/12/2026', '2026-12-13T10:00:00Z', '', 5, null]) expect(dataValida(x)).toBe(false);
  });
});

describe('leggiContenuto', () => {
  it('nuovo incarico: persona esistente o nuova, con i campi del tipo', () => {
    const esistente = leggiContenuto('nuovo-incarico', {
      prima: null, dopo: { persona: { id: 'a' }, clubId: 'x', ruoloId: 'allenatore', dalla: '2026-27', inizio: '2026-10-01', qualifica: ' U17 ' },
    });
    expect(esistente.problemi).toEqual([]);
    expect(esistente.contenuto).toEqual({
      tipo: 'nuovo-incarico', prima: null,
      dopo: { persona: { id: 'a' }, clubId: 'x', ruoloId: 'allenatore', dalla: '2026-27', inizio: '2026-10-01', qualifica: 'U17' },
    });
    const nuova = leggiContenuto('nuovo-incarico', {
      prima: null, dopo: { persona: { nome: 'Nina', cognome: 'Zeta', nazionalita: 'Italia' }, clubId: 'x', ruoloId: 'allenatore', dalla: '2026-27' },
    });
    expect(nuova.contenuto?.dopo).toMatchObject({ persona: { nome: 'Nina', cognome: 'Zeta', nazionalita: 'Italia' } });
  });

  it.each([
    ['persona senza cognome', { persona: { nome: 'Nina' }, clubId: 'x', ruoloId: 'r', dalla: '2026-27' }],
    ['senza persona', { clubId: 'x', ruoloId: 'r', dalla: '2026-27' }],
    ['senza club', { persona: { id: 'a' }, ruoloId: 'r', dalla: '2026-27' }],
    ['stagione non valida', { persona: { id: 'a' }, clubId: 'x', ruoloId: 'r', dalla: '2026-28' }],
    ['inizio fuori stagione', { persona: { id: 'a' }, clubId: 'x', ruoloId: 'r', dalla: '2026-27', inizio: '2025-09-01' }],
    ['inizio che non esiste', { persona: { id: 'a' }, clubId: 'x', ruoloId: 'r', dalla: '2026-27', inizio: '2026-09-31' }],
  ])('nuovo incarico: %s', (_caso, dopo) => {
    const r = leggiContenuto('nuovo-incarico', { prima: null, dopo });
    expect(r.contenuto).toBeUndefined();
    expect(r.problemi.length).toBeGreaterThan(0);
  });

  it('uscita: serve l’incarico e la data di fine, e la stagione finale deve tornare con la data', () => {
    expect(leggiContenuto('uscita', { prima: { incaricoId: 'i' }, dopo: { fine: '2026-09-30' } }).contenuto)
      .toEqual({ tipo: 'uscita', prima: { incaricoId: 'i' }, dopo: { fine: '2026-09-30' } });
    expect(leggiContenuto('uscita', { prima: { incaricoId: 'i' }, dopo: { fine: '2026-09-30', alla: '2026-27' } }).problemi).toEqual([]);
    expect(leggiContenuto('uscita', { prima: { incaricoId: 'i' }, dopo: { fine: '2026-09-30', alla: '2025-26' } }).problemi).not.toEqual([]);
    expect(leggiContenuto('uscita', { prima: {}, dopo: { fine: '2026-09-30' } }).problemi).not.toEqual([]);
    expect(leggiContenuto('uscita', { prima: { incaricoId: 'i' }, dopo: {} }).problemi).not.toEqual([]);
  });

  it('ruolo vacante: l’incarico di chi lascia è facoltativo; «dal» deve cadere nella stagione', () => {
    expect(leggiContenuto('ruolo-vacante', { prima: {}, dopo: { clubId: 'x', ruoloId: 'r', stagione: '2026-27' } }).contenuto)
      .toEqual({ tipo: 'ruolo-vacante', prima: {}, dopo: { clubId: 'x', ruoloId: 'r', stagione: '2026-27' } });
    const con = leggiContenuto('ruolo-vacante', {
      prima: { incaricoId: 'i' }, dopo: { clubId: 'x', ruoloId: 'r', stagione: '2026-27', dal: '2026-11-10', nota: 'Dimissioni' },
    });
    expect(con.contenuto?.prima).toEqual({ incaricoId: 'i' });
    expect(leggiContenuto('ruolo-vacante', { prima: {}, dopo: { clubId: 'x', ruoloId: 'r', stagione: '2026-27', dal: '2025-11-10' } }).problemi).not.toEqual([]);
  });

  it('cambio di ruolo: incarico di oggi e ruolo nuovo, con stagione e (se c’è) data', () => {
    expect(leggiContenuto('cambio-ruolo', { prima: { incaricoId: 'i' }, dopo: { ruoloId: 'r', dalla: '2026-27', inizio: '2026-10-15' } }).contenuto)
      .toEqual({ tipo: 'cambio-ruolo', prima: { incaricoId: 'i' }, dopo: { ruoloId: 'r', dalla: '2026-27', inizio: '2026-10-15' } });
    expect(leggiContenuto('cambio-ruolo', { prima: {}, dopo: { ruoloId: 'r', dalla: '2026-27' } }).problemi).not.toEqual([]);
  });

  it('senza «prima» e «dopo» il contenuto non vale', () => {
    for (const x of [null, 'testo', [], {}, { prima: null }, { dopo: {} }, { prima: null, dopo: 'x' }]) {
      expect(leggiContenuto('uscita', x).contenuto).toBeUndefined();
    }
  });
});

describe('leggiFonte', () => {
  it('serve un tipo noto e un nome; l’indirizzo serve a tutti tranne che alla Conferma interna', () => {
    expect(leggiFonte({ tipo: 'sito-ufficiale', nome: 'Sito', url: 'sito.example' }).fonte).toEqual({ tipo: 'sito-ufficiale', nome: 'Sito', url: 'sito.example' });
    expect(leggiFonte({ tipo: 'conferma-interna', nome: 'Conferma interna del team' }).fonte).toEqual({ tipo: 'conferma-interna', nome: 'Conferma interna del team' });
    expect(leggiFonte({ tipo: 'articolo', nome: 'Articolo' }).problemi).not.toEqual([]);
    expect(leggiFonte({ tipo: 'blog', nome: 'Blog', url: 'x' }).problemi).not.toEqual([]);
    expect(leggiFonte({ tipo: 'articolo', url: 'x' }).problemi).not.toEqual([]);
    expect(leggiFonte(null).problemi).not.toEqual([]);
  });
});

describe('leggiProposta', () => {
  const riga = (altro: Partial<RigaProposta> = {}): RigaProposta => ({
    id: 'p1', tipo: 'uscita', stato: 'in-attesa',
    contenuto: { prima: { incaricoId: 'i' }, dopo: { fine: '2026-09-30' } },
    fonte: { tipo: 'conferma-interna', nome: 'Conferma interna del team' },
    attendibilita: 'da-verificare', creata_da: 'u', creata_il: '2026-12-10T10:00:00Z', decisa_da: null, decisa_il: null, nota: null,
    ...altro,
  });

  it('una riga leggibile non ha problemi', () => {
    const p = leggiProposta(riga());
    expect(p.problemi).toEqual([]);
    expect(p).toMatchObject({ id: 'p1', tipo: 'uscita', stato: 'in-attesa', attendibilita: 'da-verificare', creataDa: 'u' });
    expect(p.contenuto?.tipo).toBe('uscita');
    expect(p.fonte?.tipo).toBe('conferma-interna');
  });

  it('una riga illeggibile non fa cadere l’elenco: porta i suoi problemi', () => {
    const p = leggiProposta(riga({ tipo: 'boh', contenuto: 5, fonte: null, attendibilita: null }));
    expect(p.contenuto).toBeUndefined();
    expect(p.fonte).toBeUndefined();
    expect(p.attendibilita).toBeUndefined();
    expect(p.problemi.length).toBeGreaterThanOrEqual(2);
  });

  it('porta la decisione e la nota', () => {
    const p = leggiProposta(riga({ stato: 'scartata', decisa_da: 'u2', decisa_il: '2026-12-11T09:00:00Z', nota: 'Doppione' }));
    expect(p).toMatchObject({ stato: 'scartata', decisaDa: 'u2', decisaIl: '2026-12-11T09:00:00Z', nota: 'Doppione' });
  });
});
