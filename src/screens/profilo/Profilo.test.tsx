import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from '../../data/caricaDemo';
import type { ProfiloPersona, RiferimentoFonte } from '../../data/DataService';
import { DemoDataService } from '../../data/DemoDataService';
import type { VoceCarriera, VoceStorico } from '../../domain/profilo';
import type { Club } from '../../domain/types';
import { ROTTE, type StatoNav } from '../../lib/navigazione';
import { testoCollegati, testoData, testoSituazione, testoStagioni } from './logica';
import { CorpoProfilo, type AzioniProfilo } from './VistaProfilo';

// Dati di prova scritti qui (persone e club di fantasia), indipendenti dal generatore.
const club = (id: string, nome: string): Club => ({ id, nome, citta: nome, paeseId: 'it' });
const voce = (id: string, ruolo: string, c: Club, altro: Partial<VoceStorico> = {}): VoceStorico => ({
  rif: { tipo: 'incarico', id }, club: c, inDemo: true, ruoloId: 'r', ruolo, dalla: '2024-25', attendibilita: 'alta', ...altro,
});
const periodo = (id: string, c: Club, altro: Partial<VoceCarriera> = {}): VoceCarriera => ({
  rif: { tipo: 'carriera', id }, club: c, inDemo: true, dalla: '2001-02', alla: '2004-05', attendibilita: 'media', ...altro,
});
const NORD = club('nord', 'Borgo Nord');
const SUD = club('sud', 'Borgo Sud');
const FUORI = club('fuori', 'Atletico Lontano');

const oggi = voce('i1', 'Direttore sportivo', NORD, { inizio: '2026-07-10', dalla: '2026-27' });
const passato = voce('i2', 'Allenatore prima squadra', FUORI, { inDemo: false, dalla: '2019-20', alla: '2021-22' });
const collegato = (nome: string) => ({
  persona: { id: nome, nome, cognome: 'Prova' }, stagioniInComune: 1, comune: [],
});
const profilo: ProfiloPersona = {
  persona: { id: 'p', nome: 'Aldo', cognome: 'Esempio' },
  attuale: oggi,
  storico: [passato],
  carriera: [periodo('c1', SUD)],
  rete: { totale: 34, anteprima: [collegato('Bea'), collegato('Cino'), collegato('Dina')] },
};

const nulla = () => {};
const AZIONI: AzioniProfilo = { onFonte: nulla, onClub: nulla, onPersona: nulla, onRete: nulla, onConfronta: nulla };
const html = (p: ProfiloPersona) => renderToStaticMarkup(<CorpoProfilo p={p} {...AZIONI} />);
const testo = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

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

describe('Profilo: oggi o ultimo incarico', () => {
  it('con un incarico attuale: "Oggi: …" e la sezione "Incarico attuale"', () => {
    const t = testo(html(profilo));
    expect(t).toContain('Aldo Esempio Oggi: Direttore sportivo · Borgo Nord');
    expect(t).toContain('Incarico attuale Direttore sportivo Borgo Nord dal 2026-27 In carica dal 10/07/2026');
    expect(t).not.toContain('Ultimo incarico');
  });

  it('senza incarico attuale: "Ultimo incarico: … (stagione)" e nessuna sezione "Incarico attuale"', () => {
    const ultimo = voce('i3', 'Allenatore prima squadra', SUD, { dalla: '2023-24', alla: '2024-25' });
    const t = testo(html({ ...profilo, attuale: undefined, ultimo, storico: [ultimo, passato] }));
    expect(t).toContain('Ultimo incarico: Allenatore prima squadra · Borgo Sud (2024-25)');
    expect(t).not.toContain('Incarico attuale');
    expect(t).not.toContain('Oggi');
    expect(t).toContain('Storico Allenatore prima squadra Borgo Sud 2023-24 – 2024-25');
  });

  it('un incarico concluso in questa stagione dice fino a quando', () => {
    const concluso = voce('i4', 'Direttore sportivo', NORD, { dalla: '2025-26', fine: '2026-10-02' });
    expect(testoStagioni(concluso)).toBe('2025-26 – 2026-27');
    expect(testoData(concluso)).toBe('Fino al 02/10/2026');
    expect(testoSituazione({ ultimo: concluso })).toBe('Ultimo incarico: Direttore sportivo · Borgo Nord (2026-27)');
  });

  it('testi: stagioni e persone collegate', () => {
    expect(testoStagioni({ dalla: '2024-25' })).toBe('dal 2024-25');
    expect(testoStagioni({ dalla: '2024-25', alla: '2024-25' })).toBe('2024-25');
    expect(testoData(passato)).toBeUndefined();
    expect(testoSituazione({})).toBeUndefined();
    expect(testoCollegati(1)).toBe('1 persona collegata');
    expect(testoCollegati(34)).toBe('34 persone collegate');
  });
});

describe('Profilo: sezioni', () => {
  it('nell\'ordine della spec', () => {
    const t = testo(html(profilo));
    const posti = ['Incarico attuale', 'Storico', 'Carriera da calciatore', '34 persone collegate', 'Confronta con…']
      .map((s) => t.indexOf(s));
    expect(posti.every((p) => p >= 0)).toBe(true);
    expect([...posti].sort((a, b) => a - b)).toEqual(posti);
    expect(t).toContain('34 persone collegate Bea Prova, Cino Prova, Dina Prova…');
    expect(t).toContain('Carriera da calciatore Borgo Sud 2001-02 – 2004-05');
  });

  it('senza carriera da calciatore, storico o rete la sezione non compare', () => {
    const h = html({ ...profilo, storico: [], carriera: [], rete: { totale: 0, anteprima: [] } });
    expect(h).not.toContain('Carriera da calciatore');
    expect(h).not.toContain('Storico');
    expect(h).not.toContain('persone collegate');
    expect(h).toContain('Confronta con…');
  });

  it('chi è stato solo calciatore: niente riga "Oggi" né "Ultimo incarico"', () => {
    const t = testo(html({ ...profilo, attuale: undefined, storico: [] }));
    expect(t).not.toContain('Oggi');
    expect(t).not.toContain('Ultimo incarico');
    expect(t).toContain('Carriera da calciatore');
  });

  it('nessuna etichetta Alta o Media; "Fonti discordanti" sì', () => {
    expect(html(profilo)).not.toMatch(/attendibilita (alta|media)/);
    const h = html({ ...profilo, attuale: { ...oggi, attendibilita: 'fonti-discordanti' } });
    expect(h.match(/attendibilita fonti-discordanti/g)).toHaveLength(2);
  });

  it('la squadra seguita sta accanto al club', () => {
    expect(testo(html({ ...profilo, attuale: { ...oggi, qualifica: 'U17' } }))).toContain('Borgo Nord · U17');
  });

  it('profili professionali inventati: testo, nessun link e nessun indirizzo', () => {
    const h = html({ ...profilo, persona: { ...profilo.persona, profili: [{ tipo: 'LinkedIn', indirizzo: 'profili.example/aldo' }] } });
    expect(h).toContain('LinkedIn: link disponibile con i dati reali');
    expect(h).not.toContain('<a ');
    expect(h).not.toContain('profili.example');
  });
});

describe('Profilo: tocchi', () => {
  const registra = () => {
    const fatti: string[] = [];
    const tasti = elementi(CorpoProfilo({
      p: profilo,
      onFonte: (r: RiferimentoFonte[]) => fatti.push(`fonte ${r.map((x) => `${x.tipo}:${x.id}`).join(' ')}`),
      onClub: (id) => fatti.push(`club ${id}`),
      onPersona: (id) => fatti.push(`persona ${id}`),
      onRete: () => fatti.push('rete'),
      onConfronta: () => fatti.push('confronta'),
    }), (p) => typeof p.onClick === 'function');
    tasti.forEach((t) => (t.props.onClick as () => void)());
    return fatti;
  };

  it('ogni voce apre la sua Fonte, poi Rete e Confronto', () => {
    expect(registra()).toEqual([
      'fonte incarico:i1', 'club nord', 'fonte incarico:i2', 'fonte carriera:c1', 'club sud', 'rete', 'confronta',
    ]);
  });

  it('un club fuori dalla demo è solo testo: nessun tasto per la scheda', () => {
    const h = html(profilo);
    expect(h).toContain('Atletico Lontano');
    expect(h).not.toContain('Apri la scheda di Atletico Lontano');
    expect(h).toContain('aria-label="Apri la scheda di Borgo Nord"');
  });
});

describe('Profilo: con il servizio dati della demo', () => {
  const dati = caricaDatiDemo();
  const servizio = new DemoDataService(dati);

  it('ogni persona con un incarico ha un profilo che si disegna', async () => {
    const persone = [...new Set([...dati.incarichi, ...dati.carriere].map((x) => x.personaId))];
    let conOggi = 0;
    for (const id of persone.slice(0, 80)) {
      const p = (await servizio.profilo(id))!;
      const t = testo(html(p));
      expect(t).toContain(`${p.persona.nome} ${p.persona.cognome}`);
      if (p.attuale) { conOggi++; expect(t).toContain('Oggi: '); }
      if (!p.attuale && p.ultimo) expect(t).toContain('Ultimo incarico: ');
      if (p.carriera.length === 0) expect(t).not.toContain('Carriera da calciatore');
      for (const v of [...p.storico, ...p.carriera]) expect(await servizio.fonte(v.rif)).toBeDefined();
    }
    expect(conOggi).toBeGreaterThan(0);
  });
});

describe('Profilo: indietro un passo alla volta', () => {
  it('Fonte → Profilo → elenco del "+N" → scheda', async () => {
    const router = createMemoryRouter(
      [{ path: '/club/:id', element: null }, { path: '/persona/:id', element: null }],
      { initialEntries: ['/club/a'] },
    );
    const dove = () => router.state.location.pathname;
    const pannello = () => (router.state.location.state as StatoNav | null)?.pannello?.tipo;

    // Come fanno la scheda (elenco, poi nome) e il Profilo (voce).
    await router.navigate('/club/a', { state: { pannello: { tipo: 'elenco', chiave: 'a/scouting' } } satisfies StatoNav });
    await router.navigate(ROTTE.persona('p'));
    expect(pannello()).toBeUndefined();
    await router.navigate(ROTTE.persona('p'), { state: { pannello: { tipo: 'fonte', rif: [] } } satisfies StatoNav });

    await router.navigate(-1);
    expect([dove(), pannello()]).toEqual(['/persona/p', undefined]);
    await router.navigate(-1);
    expect([dove(), pannello()]).toEqual(['/club/a', 'elenco']);
    await router.navigate(-1);
    expect([dove(), pannello()]).toEqual(['/club/a', undefined]);
    router.dispose();
  });
});
