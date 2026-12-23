import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DemoDataService } from '../../data/DemoDataService';
import { incarico, indiceDiProva } from '../../domain/baseDiProva';
import { filtraCambi, opzioniFiltri, ricavaCambi, riepiloga, type FiltriNovita } from '../../domain/novita';
import { conFiltro, chiaveFiltri, leggiFiltri, quando, ruoloValido, salvaFiltri, vociRiepilogo } from './logica';
import { VistaNovita, type DatiNovita } from './VistaNovita';

const OGGI = '2026-12-08';
const nulla = () => {};

// ---------------------------------------------------------------------------
// Dati di prova scritti qui (persone di fantasia), indipendenti dal generatore
// ---------------------------------------------------------------------------

const base = indiceDiProva();
const indice = indiceDiProva({
  paesi: [{ id: 'it', nome: 'Italia', ordine: 1 }, { id: 'ch', nome: 'Svizzera', ordine: 2 }],
  competizioni: [...base.competizioni, {
    id: 'lega', paeseId: 'ch', nome: 'Lega di prova', livello: 1, squadraGiovanilePrincipale: 'U21', zone: [], gironi: [],
  }],
  club: [...['x', 'y'].map((id) => base.clubPerId.get(id)!), { id: 'z', nome: 'Zeta', citta: 'Zeta', paeseId: 'ch' }],
  partecipazioni: [
    ...['x', 'y'].map((clubId) => ({ clubId, competizioneId: 'prova', gironeId: 'A', stagione: '2026-27' })),
    { clubId: 'z', competizioneId: 'lega', stagione: '2026-27' },
  ],
  incarichi: [
    incarico('a', 'x', 'direttore-sportivo', { fine: '2026-10-01' }),
    incarico('a', 'x', 'direttore-generale', { inizio: '2026-10-05' }),
    incarico('b', 'y', 'allenatore', { inizio: '2026-12-05', attendibilita: 'fonti-discordanti' }),
    incarico('c', 'z', 'allenatore', { inizio: '2026-12-07' }),
  ],
  vacanti: [{
    id: 'v', clubId: 'y', ruoloId: 'direttore-sportivo', stagione: '2026-27', fonteId: 'f',
    verificatoIl: '2026-12-07', dal: '2026-12-06',
  }],
});
const tutti = ricavaCambi(indice, OGGI);

const dati = (filtri: FiltriNovita = {}): DatiNovita => {
  const cambi = filtraCambi(tutti, filtri);
  return { oggi: OGGI, cambi, settimana: riepiloga(cambi, OGGI), opzioni: opzioniFiltri(indice, filtri) };
};
const html = (d: DatiNovita, filtri: FiltriNovita = {}) => renderToStaticMarkup(
  <MemoryRouter><VistaNovita {...d} filtri={filtri} onFiltro={nulla} onFonte={nulla} /></MemoryRouter>,
);
const testo = (h: string) => h.replace(/<select.*?<\/select>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const voci = (h: string) => h.match(/class="novita-cambio /g)?.length ?? 0;

/** Tutti gli elementi React (anche annidati) con una certa proprietà, senza disegnarli. */
function elementi(nodo: ReactNode, filtro: (props: Record<string, unknown>) => boolean): ReactElement<Record<string, unknown>>[] {
  const trovati: ReactElement<Record<string, unknown>>[] = [];
  const visita = (x: ReactNode) => {
    if (Array.isArray(x)) { x.forEach(visita); return; }
    if (!isValidElement<Record<string, unknown>>(x)) return;
    if (filtro(x.props)) trovati.push(x);
    visita(x.props.children as ReactNode);
  };
  visita(nodo);
  return trovati;
}

// ---------------------------------------------------------------------------

describe('Novità: elenco', () => {
  it('dal più recente, con persona, ruolo, club, competizione, fonte e data', () => {
    const h = html(dati());
    expect(voci(h)).toBe(tutti.length);
    const t = testo(h);
    expect(t).toContain('Nuovo incarico ieri Carlo Gamma Allenatore prima squadra ZE Zeta Lega di prova Comunicato di prova · 07/12/2026');
    expect(t).toContain(`Cambio di ruolo ${quando('2026-10-05', OGGI)}`);
    expect(t).toContain('Aldo Alfa Direttore generale Prima: Direttore sportivo');
    expect(t.indexOf('Carlo Gamma')).toBeLessThan(t.indexOf('Bruno Beta'));
  });

  it('tocco sulla persona → Profilo, sul club → scheda; il vacante non ha persona', () => {
    const h = html(dati());
    expect(h).toContain('href="/persona/c"');
    expect(h).toContain('href="/club/z"');
    const vacante = html(dati({ paeseId: 'it' })).split('<li class="novita-cambio ruolo-vacante"')[1].split('</li>')[0];
    expect(vacante).toContain('Vacante');
    expect(vacante).not.toContain('/persona/');
  });

  it('«Chi conosce?» apre la Rete, solo nei cambi con una persona', () => {
    const h = html(dati());
    expect(h).toContain('href="/persona/c/rete"');
    expect(h.match(/>Chi conosce\?<\/a>/g)).toHaveLength(tutti.filter((c) => c.persona).length);
  });

  it('in riga l\'attendibilità si vede solo con Fonti discordanti', () => {
    expect(testo(html(dati({ paeseId: 'it' }))).match(/Fonti discordanti/g)).toHaveLength(1);
    expect(testo(html(dati({ paeseId: 'ch' })))).not.toMatch(/Alta|Fonti discordanti/);
  });

  it('il tasto della fonte chiede il dato di quel cambio', () => {
    const chiesti: unknown[] = [];
    const d = dati({ paeseId: 'ch' });
    const albero = VistaNovita({ ...d, filtri: {}, onFiltro: nulla, onFonte: (r) => chiesti.push(r) });
    const [voce] = elementi(albero, (p) => 'c' in p);
    const disegnata = (voce.type as (p: unknown) => ReactNode)(voce.props);
    const [tasto] = elementi(disegnata, (p) => p.className === 'fonte tocco');
    (tasto.props.onClick as () => void)();
    expect(chiesti).toEqual([d.cambi[0].rif]);
  });
});

describe('Novità: riepilogo', () => {
  it('conta per tipo gli ultimi 7 giorni, al singolare e al plurale', () => {
    expect(vociRiepilogo(riepiloga(tutti, OGGI)).map((v) => v.testo)).toEqual(['2 nuovi incarichi', '1 ruolo vacante']);
    expect(testo(html(dati()))).toContain('Ultimi 7 giorni · 02/12 – 08/12 2 nuovi incarichi 1 ruolo vacante');
  });

  it('segue i filtri', () => {
    expect(testo(html(dati({ paeseId: 'ch' })))).toContain('02/12 – 08/12 1 nuovo incarico Paese');
  });

  it('settimana senza cambi', () => {
    const vuota = { ...dati(), settimana: riepiloga([], OGGI) };
    expect(testo(html(vuota))).toContain('02/12 – 08/12 Nessun cambio Paese');
  });
});

describe('Novità: filtri', () => {
  it('il girone compare solo dove ci sono gironi', () => {
    expect(html(dati())).not.toContain('aria-label="Girone"');
    expect(html(dati({ competizioneId: 'lega' }), { competizioneId: 'lega' })).not.toContain('aria-label="Girone"');
    expect(html(dati({ competizioneId: 'prova' }), { competizioneId: 'prova' })).toContain('aria-label="Girone"');
  });

  it('mostra la scelta fatta, e «Tutti» senza scelta', () => {
    const f = { paeseId: 'ch' };
    expect(testo(html(dati(f), f))).toContain('Paese Svizzera Competizione Tutte');
    expect(html(dati(f), f)).toContain('<option value="ch" selected="">Svizzera</option>');
    expect(voci(html(dati(f), f))).toBe(1);
  });

  it('ogni menu cambia il suo filtro', () => {
    const scelte: unknown[] = [];
    const albero = VistaNovita({
      ...dati({ competizioneId: 'prova' }), filtri: {}, onFonte: nulla,
      onFiltro: (campo, id) => scelte.push([campo, id]),
    });
    for (const f of elementi(albero, (p) => 'onScegli' in p)) (f.props.onScegli as (id: string) => void)(String(f.props.nome));
    expect(scelte).toEqual([
      ['paeseId', 'Paese'], ['competizioneId', 'Competizione'], ['gironeId', 'Girone'], ['ruoloId', 'Ruolo'],
    ]);
  });

  it('per ruolo: trova il cambio di ruolo sia con quello nuovo sia con quello lasciato', () => {
    const f = { ruoloId: 'direttore-sportivo' };
    const t = testo(html(dati(f), f));
    expect(t).toContain('Ruolo Direttore sportivo');
    expect(t).toContain('Aldo Alfa Direttore generale Prima: Direttore sportivo');
    expect(t).not.toContain('Gamma');
    expect(voci(html(dati(f), f))).toBe(2);
    const nessuno = { paeseId: 'ch', ...f };
    expect(testo(html(dati(nessuno), nessuno))).toContain('Nessun cambio con questi filtri.');
  });

  it('un ruolo che la competizione scelta non ha non resta come filtro nascosto', () => {
    const opzioni = opzioniFiltri(indice);
    expect(ruoloValido({ ruoloId: 'allenatore' }, opzioni)).toBe(true);
    expect(ruoloValido({}, opzioni)).toBe(true);
    expect(ruoloValido({ ruoloId: 'sparito' }, opzioni)).toBe(false);
  });

  it('cambiando paese o competizione cadono le scelte che ne dipendono', () => {
    const f = { paeseId: 'it', competizioneId: 'prova', gironeId: 'A', ruoloId: 'allenatore' };
    expect(conFiltro(f, 'paeseId', 'ch')).toEqual({ paeseId: 'ch', ruoloId: 'allenatore' });
    expect(conFiltro(f, 'competizioneId', undefined)).toEqual({ paeseId: 'it', ruoloId: 'allenatore' });
    expect(conFiltro(f, 'gironeId', undefined)).toEqual({ paeseId: 'it', competizioneId: 'prova', ruoloId: 'allenatore' });
    expect(chiaveFiltri(f)).not.toBe(chiaveFiltri(conFiltro(f, 'gironeId', undefined)));
  });

  it('restano in memoria: tornando sulla schermata si ritrovano', () => {
    salvaFiltri({ paeseId: 'ch' });
    expect(leggiFiltri()).toEqual({ paeseId: 'ch' });
    salvaFiltri({});
  });
});

describe('Novità: stato vuoto', () => {
  it('senza filtri parla del periodo, non di filtri', () => {
    const h = html({ ...dati(), cambi: [] });
    expect(testo(h)).toContain('Nessun cambio in questo periodo.');
    expect(testo(h)).not.toContain('con questi filtri');
    expect(voci(h)).toBe(0);
  });

  it('con un filtro attivo lo dice, e i filtri restano per tornare indietro', () => {
    const f = { paeseId: 'ch' };
    const h = html({ ...dati(f), cambi: [] }, f);
    expect(testo(h)).toContain('Nessun cambio con questi filtri.');
    expect(testo(h)).not.toContain('in questo periodo');
    expect(h).toContain('aria-label="Paese"');
    expect(voci(h)).toBe(0);
  });
});

describe('Novità: date', () => {
  it('«giorni fa» si conta dalla data di riferimento, non dal telefono', () => {
    vi.useFakeTimers({ now: new Date('2030-01-01T12:00:00Z') });
    expect([OGGI, '2026-12-07', '2026-12-05'].map((d) => quando(d, OGGI))).toEqual(['oggi', 'ieri', '3 giorni fa']);
    vi.useRealTimers();
  });
});

describe('Novità: con i dati della demo', () => {
  it('ogni cambio si disegna, senza buchi', async () => {
    const s = new DemoDataService();
    const d = {
      oggi: await s.dataRiferimento(), cambi: await s.novita(),
      settimana: await s.riepilogoSettimana(), opzioni: await s.opzioniNovita(),
    };
    const h = html(d);
    expect(voci(h)).toBe(d.cambi.length);
    expect(h).not.toMatch(/undefined|NaN|\[object/);
  });
});
