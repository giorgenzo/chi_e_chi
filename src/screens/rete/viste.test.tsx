// Rete, scelta della persona e Confronto: dati di prova scritti qui, chiesti al servizio e disegnati senza browser.
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DemoDataService } from '../../data/DemoDataService';
import { incarico, indiceDiProva, persona } from '../../domain/baseDiProva';
import type { Confronto } from '../../domain/rete';
import { CorpoConfronto } from './VistaConfronto';
import { ElencoRete, SceltaFiltro } from './VistaRete';
import { RisultatiScelta } from './VistaScelta';

const passato = (dalla: string, alla = dalla) => ({ dalla, alla });

const servizio = new DemoDataService({
  ...indiceDiProva({
    persone: [
      persona('a', 'Aldo', 'Alfa'), persona('b', 'Bruno', 'Beta'), persona('c', 'Carlo', 'Gamma'),
      persona('d', 'Dario', 'Delta'), persona('e', 'Elio', 'Epsilon'), persona('z', 'Zeno', 'Solo'),
      persona('m1', 'Marco', 'Prova'), persona('m2', 'Marco', 'Prova'),
    ],
    incarichi: [
      incarico('a', 'x', 'direttore-sportivo', passato('2019-20', '2022-23')),
      // Oggi con un incarico: Epsilon (2 stagioni in comune) e Beta (1). Senza: Gamma (3) e Delta (1).
      incarico('b', 'x', 'allenatore', passato('2019-20')),
      incarico('b', 'y', 'allenatore'),
      incarico('c', 'x', 'allenatore', passato('2019-20', '2021-22')),
      incarico('d', 'x', 'allenatore', passato('2022-23')),
      incarico('e', 'x', 'scouting-prima-squadra', passato('2020-21', '2021-22')),
      incarico('e', 'y', 'direttore-sportivo'),
      incarico('z', 'y', 'scouting-settore-giovanile', passato('2015-16')),
      incarico('m1', 'y', 'scouting-prima-squadra'),
      incarico('m2', 'y', 'allenatore', passato('2024-25')),
    ],
  }),
  classifiche: [],
});

const alfa = persona('a', 'Aldo', 'Alfa');
const html = (el: ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);
/** I nomi delle righe, nell'ordine in cui si vedono. */
const nomi = (h: string) => [...h.matchAll(/<span class="nome">([^<]*)/g)].map((m) => m[1].trim());
const link = (h: string) => [...h.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);

describe('Rete', () => {
  it('prima chi ha un incarico oggi, poi chi ha più stagioni in comune', async () => {
    const h = html(<ElencoRete vista={(await servizio.rete('a'))!} di={alfa} />);
    expect(nomi(h)).toEqual(['Elio Epsilon', 'Bruno Beta', 'Carlo Gamma', 'Dario Delta']);
    expect(h).toContain('4 persone collegate');
    expect(h).toContain('Oggi: Direttore sportivo · Ipsilon');
    expect(h).toContain('2019-20 – 2021-22');
    // Ogni ruolo sta accanto al nome di chi lo aveva.
    expect(h).toContain('<span class="rete-chi">Alfa</span>: Direttore sportivo');
    expect(h).toContain('<span class="rete-chi">Gamma</span>: Allenatore prima squadra');
  });

  it('chi ha un incarico oggi sta in una sezione sua, sopra le altre', async () => {
    const h = html(<ElencoRete vista={(await servizio.rete('a'))!} di={alfa} />);
    const titoli = [...h.matchAll(/<h2[^>]*>([^<]*)/g)].map((m) => m[1]);
    expect(titoli).toEqual(['Oggi con un incarico · 2', 'Senza incarico oggi · 2']);
    expect(h.indexOf('Elio Epsilon')).toBeLessThan(h.indexOf('Senza incarico oggi'));
    expect(h.indexOf('Senza incarico oggi')).toBeLessThan(h.indexOf('Carlo Gamma'));
  });

  it('con il filtro «Oggi» non ci sono sezioni', async () => {
    const h = html(<ElencoRete vista={(await servizio.rete('a', 'oggi'))!} di={alfa} />);
    expect(h).not.toContain('<h2');
  });

  it('i nomi nelle frasi sono cognomi; con lo stesso cognome, nome e cognome', async () => {
    const h = html(<ElencoRete vista={(await servizio.rete('a'))!} di={alfa} />);
    expect(h).toContain('<span class="rete-chi">Epsilon</span>: Scouting');
    const stessi = html(<ElencoRete vista={(await servizio.rete('a'))!} di={persona('a', 'Aldo', 'Gamma')} />);
    expect(stessi).toContain('<span class="rete-chi">Aldo Gamma</span>: Direttore sportivo');
    expect(stessi).toContain('<span class="rete-chi">Carlo Gamma</span>: Allenatore prima squadra');
  });

  it('un tocco su una persona apre il suo Profilo', async () => {
    const h = html(<ElencoRete vista={(await servizio.rete('a'))!} di={alfa} />);
    expect(link(h)).toEqual(['/persona/e', '/persona/b', '/persona/c', '/persona/d']);
  });

  it('filtro «Oggi con un incarico»', async () => {
    const h = html(<ElencoRete vista={(await servizio.rete('a', 'oggi'))!} di={alfa} />);
    expect(nomi(h)).toEqual(['Elio Epsilon', 'Bruno Beta']);
    expect(h).toContain('2 di 4 persone collegate');
  });

  it('il filtro scelto è segnato', () => {
    const h = html(<SceltaFiltro filtro="oggi" onFiltro={vi.fn()} />);
    expect(h).toMatch(/aria-pressed="false">Tutti</);
    expect(h).toMatch(/aria-pressed="true">Oggi con un incarico</);
  });

  it('nessun collegamento, o nessuno oggi', async () => {
    const vuota = (await servizio.rete('z'))!;
    expect(html(<ElencoRete vista={{ ...vuota, totale: 0, righe: [] }} di={alfa} />)).toContain('Nessuna persona collegata:');
    expect(html(<ElencoRete vista={{ filtro: 'oggi', totale: 2, righe: [] }} di={alfa} />))
      .toContain('Nessuna persona collegata ha un incarico oggi');
  });
});

describe('scelta della persona', () => {
  const scegli = async (testo: string) =>
    html(<RisultatiScelta daId="a" trovate={await servizio.cercaPersone(testo, { escludi: 'a' })} />);

  it('tollera un errore di battitura e distingue gli omonimi dall’incarico', async () => {
    const h = await scegli('Marko Prova');
    expect(nomi(h)).toEqual(['Marco Prova', 'Marco Prova']);
    expect(h).toContain('Oggi: Scouting · Ipsilon');
    expect(h).toContain('Ultimo incarico: Allenatore prima squadra · Ipsilon (2024-25)');
    expect(link(h).sort()).toEqual(['/confronto/a/m1', '/confronto/a/m2']);
  });

  it('non propone la persona di partenza, e non trova i club', async () => {
    expect(await scegli('Aldo Alfa')).toContain('Nessuna persona con questo nome');
    expect(await scegli('Ics')).not.toContain('href=');
  });
});

describe('Confronto', () => {
  it('nessun punto in comune', async () => {
    const h = html(<CorpoConfronto confronto={(await servizio.confronto('a', 'z'))!} />);
    expect(h).toContain('Nessun punto in comune');
    expect(h).not.toContain('Club e stagioni in comune');
    expect(nomi(h)).toEqual(['Aldo Alfa', 'Zeno Solo']);
  });

  it('club in comune con i ruoli e conoscenze in comune', async () => {
    const h = html(<CorpoConfronto confronto={(await servizio.confronto('a', 'c'))!} />);
    expect(h).toContain('<span class="rete-chi">Aldo Alfa</span>: Direttore sportivo');
    expect(h).toContain('<span class="rete-chi">Carlo Gamma</span>: Allenatore prima squadra');
    expect(h).toContain('2019-20 – 2021-22');
    expect(h).toContain('Con Aldo Alfa');
    expect(h).toContain('Con Carlo Gamma');
    expect(link(h)).toContain('/persona/e');
  });

  it('club e conoscenze sono due sezioni distinte, con il conteggio', async () => {
    const h = html(<CorpoConfronto confronto={(await servizio.confronto('a', 'c'))!} />);
    const titoli = [...h.matchAll(/<h2[^>]*>([^<]*)/g)].map((m) => m[1]);
    expect(titoli).toEqual(['Club e stagioni in comune · 1', 'Conoscenze in comune · 2']);
  });

  it('una conoscenza dice chi aveva quale ruolo, col cognome, e «Entrambi» se il ruolo è lo stesso', async () => {
    const h = html(<CorpoConfronto confronto={(await servizio.confronto('a', 'c'))!} />);
    expect(h).toContain('<span class="rete-chi">Alfa</span>: Direttore sportivo');
    expect(h).toContain('<span class="rete-chi">Epsilon</span>: Scouting');
    expect(h).toContain('Entrambi: Allenatore prima squadra');
    expect(h).not.toMatch(/\blui\b|l’altro|l'altro/i);
  });

  it('solo conoscenze, e legami da calciatore', () => {
    const conoscenza = {
      persona: persona('k', 'Kevin', 'Kappa'),
      conA: [{ club: { id: 'x', nome: 'Ics' }, stagione: '2010-11', mio: [{ tipo: 'calciatore' }], suo: [{ tipo: 'calciatore' }] }],
      conB: [],
    };
    const confronto = {
      a: persona('a', 'Aldo', 'Alfa'), b: persona('z', 'Zeno', 'Solo'), inComune: [], conoscenze: [conoscenza],
    } as unknown as Confronto;
    const h = html(<CorpoConfronto confronto={confronto} />);
    expect(h).toContain('Nessun club in comune</p>');
    expect(h).toContain('Ics <span class="rete-stagioni">2010-11</span>');
    expect(h).toContain('Compagni di squadra');
  });

  it('due persone con lo stesso cognome: nelle frasi dei legami, nomi interi', () => {
    const ds = [{ tipo: 'incarico', ruoloId: 'direttore-sportivo', ruolo: 'Direttore sportivo' }];
    const conoscenza = {
      persona: persona('k', 'Kevin', 'Kappa'),
      conA: [{ club: { id: 'x', nome: 'Ics' }, stagione: '2020-21', mio: ds, suo: [{ tipo: 'calciatore' }] }],
      conB: [{ club: { id: 'x', nome: 'Ics' }, stagione: '2021-22', mio: ds, suo: [{ tipo: 'calciatore' }] }],
    };
    const confronto = {
      a: persona('a', 'Aldo', 'Alfa'), b: persona('b', 'Bruno', 'Alfa'), inComune: [], conoscenze: [conoscenza],
    } as unknown as Confronto;
    const h = html(<CorpoConfronto confronto={confronto} />);
    expect(h).toContain('<span class="rete-chi">Aldo Alfa</span>: Direttore sportivo');
    expect(h).toContain('<span class="rete-chi">Bruno Alfa</span>: Direttore sportivo');
    expect(h).toContain('<span class="rete-chi">Kevin Kappa</span>: Calciatore');
  });
});
