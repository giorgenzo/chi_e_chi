// Italia ed Europa: raggruppamento, ordine, conteggi, i tre tocchi, cronologia e larghezza delle voci.
import { readFileSync } from 'node:fs';
import { createMemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from '../../data/caricaDemo';
import { DemoDataService } from '../../data/DemoDataService';
import { chiaveListaDi, prendiClubSfogliato, ricordaClubSfogliato } from '../../lib/listaScheda';
import { statoLista } from './modello';
import { chiaveCampionati, leggiCampionati, paesiEsteri, sottotitoloCampionato, titoloCampionato } from './europa';
import { campionatoAperto, conCampionato, conVoce, type SceltaEsplora } from './scelta';
import { allineaAllaStoria, passiApri, passiElenco, passiLascia, type Passo, type StatoEsplora } from './storia';

const servizio = new DemoDataService(caricaDatiDemo(new Date('2026-12-29T12:00:00Z')));
const campionatiDemo = async () => leggiCampionati(servizio, await servizio.paesi());

describe('Europa: raggruppamento, ordine e conteggi', () => {
  it('tutto ciò che non è l’Italia, Svizzera compresa, nell’ordine dei paesi', async () => {
    const paesi = await servizio.paesi();
    expect(paesiEsteri(paesi).map((p) => p.id)).toEqual(['ch', 'de', 'en', 'es', 'fr', 'nl', 'be', 'pt', 'at']);
    // L'ordine viene dal campo `ordine`, non da come arrivano.
    expect(paesiEsteri([...paesi].reverse()).map((p) => p.id)).toEqual(paesiEsteri(paesi).map((p) => p.id));
  });

  it('una riga per campionato, con paese in evidenza, nome e numero di club', async () => {
    const righe = (await campionatiDemo()).map((c) => `${c.paese.nome} | ${sottotitoloCampionato(c)}`);
    expect(righe).toEqual([
      'Svizzera | Super League · 12 club',
      'Germania | Bundesliga · 18 club',
      'Inghilterra | Premier League · 20 club',
      'Spagna | LaLiga · 20 club',
      'Francia | Ligue 1 · 18 club',
      'Paesi Bassi | Eredivisie · 18 club',
      'Belgio | Pro League · 18 club',
      'Portogallo | Primeira Liga · 18 club',
      'Austria | Bundesliga · 12 club',
    ]);
    expect(titoloCampionato((await campionatiDemo())[1])).toBe('Germania · Bundesliga');
  });

  it('un paese con più competizioni ha una riga per ognuna; con i gironi si sommano i club', async () => {
    const d = structuredClone(caricaDatiDemo(new Date('2026-12-29T12:00:00Z')));
    const prima = d.competizioni.find((c) => c.paeseId === 'de')!;
    d.competizioni.push({
      ...prima, id: 'seconda-de', nome: '2. Bundesliga', livello: 2,
      gironi: [{ id: 'N', nome: 'Nord', incluso: true }, { id: 'S', nome: 'Sud', incluso: true }],
    });
    for (const [n, gironeId] of [[1, 'N'], [2, 'S'], [3, 'S']] as const) {
      d.club.push({ id: `prova-${n}`, nome: `Club di prova ${n}`, citta: 'Città', paeseId: 'de' });
      d.partecipazioni.push({ clubId: `prova-${n}`, competizioneId: 'seconda-de', stagione: d.stagione, gironeId });
    }
    const s = new DemoDataService(d);
    const tedeschi = (await leggiCampionati(s, await s.paesi())).filter((c) => c.paese.id === 'de');
    expect(tedeschi.map(sottotitoloCampionato)).toEqual(['Bundesliga · 18 club', '2. Bundesliga · 3 club']);
  });

  it('la chiave di cache cambia se cambiano i paesi', async () => {
    const esteri = paesiEsteri(await servizio.paesi());
    expect(chiaveCampionati(esteri)).not.toBe(chiaveCampionati(esteri.slice(1)));
  });
});

describe('Europa: tre tocchi (Europa ▸ campionato ▸ club)', () => {
  it('dalla prima apertura: «Europa» mostra l’elenco, il campionato i club, il club la scheda', async () => {
    const campionati = await campionatiDemo();
    // 1° tocco.
    let scelta: SceltaEsplora = conVoce({}, 'europa');
    expect(campionatoAperto(scelta, campionati)).toBeUndefined();
    // 2° tocco: ogni riga apre una lista di club.
    for (const c of campionati) {
      scelta = conCampionato(scelta, c.competizione.id);
      const { competizione } = campionatoAperto(scelta, campionati)!;
      const classifica = await servizio.classifica(competizione.id);
      const club = classifica ? undefined : await servizio.clubDelGirone(competizione.id);
      const lista = statoLista({ competizione, classifica, pronta: true, club, clubPronti: true });
      if (lista.tipo !== 'classifica' && lista.tipo !== 'senza-classifica') throw new Error(lista.tipo);
      expect(lista.card).toHaveLength(c.club!);
      // 3° tocco: la scheda esiste.
      expect(await servizio.schedaClub(lista.card[0].club.id)).toBeDefined();
    }
  });
});

/** Un router in memoria al posto del browser: stesse voci di cronologia, senza disegnare nulla. */
function cronologia(stato?: StatoEsplora) {
  const router = createMemoryRouter(
    [{ path: '/', element: null }, { path: '/club/:id', element: null }],
    { initialEntries: ['/prima', { pathname: '/', state: stato }], initialIndex: 1 },
  );
  const nav = () => (router.state.location.state ?? {}) as StatoEsplora;
  const esegui = async (passi: Passo[]) => {
    for (const p of passi) {
      if (p.tipo === 'indietro') await router.navigate(-1);
      else await router.navigate('/', { replace: p.tipo === 'sostituisci', state: p.stato });
    }
  };
  return { router, nav, esegui };
}

/** La memoria dopo il passo, come fa la schermata. */
const allinea = (s: SceltaEsplora, stato: StatoEsplora) => allineaAllaStoria(s, stato) ?? s;

describe('Europa: Indietro', () => {
  it('dal campionato aperto torna all’elenco, restando in Esplora; Avanti lo riapre', async () => {
    const { router, nav, esegui } = cronologia();
    let scelta: SceltaEsplora = { voce: 'europa', campionato: 'bundesliga-germania' };
    await esegui(passiApri(nav(), 'bundesliga-germania'));
    expect(nav()).toEqual({ campionatoEuropa: 'bundesliga-germania', sopraElenco: true });

    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/');
    expect(nav().campionatoEuropa).toBeNull();
    scelta = allinea(scelta, nav());
    expect(scelta.campionato).toBeNull();

    await router.navigate(1);
    expect(allinea(scelta, nav()).campionato).toBe('bundesliga-germania');
  });

  it('«‹ Campionati» (e di nuovo «Europa») è lo stesso passo indietro, senza allungare la cronologia', async () => {
    const { router, nav, esegui } = cronologia();
    await esegui(passiApri(nav(), 'bundesliga-germania'));
    expect(passiElenco(nav())).toEqual([{ tipo: 'indietro' }]);
    await esegui(passiElenco(nav()));
    expect(nav().campionatoEuropa).toBeNull();
    // Sotto l'elenco c'è solo ciò che c'era prima di Esplora.
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/prima');
  });

  it('senza l’elenco sotto (app riaperta, prima del primo tocco) la pagina diventa l’elenco', async () => {
    const { nav, esegui } = cronologia();
    await esegui(passiElenco(nav()));
    expect(nav().campionatoEuropa).toBeNull();
  });

  it('passando a «Italia» si toglie il passo in più e il campionato resta ricordato', async () => {
    const { router, nav, esegui } = cronologia();
    let scelta: SceltaEsplora = { voce: 'europa', campionato: 'bundesliga-germania' };
    await esegui(passiApri(nav(), 'bundesliga-germania'));
    scelta = conVoce(scelta, 'italia');
    await esegui(passiLascia(nav()));
    expect(allinea(scelta, nav()).campionato).toBe('bundesliga-germania');
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/prima');
  });

  it('se la pagina è già sopra un elenco non se ne aggiunge un altro', async () => {
    const { router, nav, esegui } = cronologia();
    await esegui(passiApri(nav(), 'bundesliga-germania'));
    await esegui(passiApri(nav(), 'premier-league'));
    expect(nav()).toEqual({ campionatoEuropa: 'premier-league', sopraElenco: true });
    await router.navigate(-1);
    expect(nav().campionatoEuropa).toBeNull();
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/prima');
  });

  it('tornando dalla scheda si ritrovano campionato e club evidenziato, con l’elenco ancora sotto', async () => {
    const campionati = await campionatiDemo();
    const { router, nav, esegui } = cronologia();
    let scelta: SceltaEsplora = { voce: 'europa', campionato: 'bundesliga-germania' };
    await esegui(passiApri(nav(), 'bundesliga-germania'));
    const lista = chiaveListaDi('bundesliga-germania');
    await router.navigate('/club/bayern-monaco', { state: { chiaveLista: lista } });
    ricordaClubSfogliato(lista, 'borussia-dortmund'); // nella scheda si è sfogliato
    await router.navigate(-1);

    scelta = allinea(scelta, nav());
    expect(campionatoAperto(scelta, campionati)?.competizione.id).toBe('bundesliga-germania');
    expect(prendiClubSfogliato(lista)).toBe('borussia-dortmund');
    expect(nav().sopraElenco).toBe(true);
    await router.navigate(-1);
    expect(nav().campionatoEuropa).toBeNull();
  });

  it('in Italia la cronologia non tocca la memoria', () => {
    expect(allineaAllaStoria({ voce: 'italia', campionato: 'bundesliga-germania' }, { campionatoEuropa: null })).toBeUndefined();
    expect(allineaAllaStoria({ voce: 'europa', campionato: 'bundesliga-germania' }, {})).toBeUndefined();
  });
});

describe('Selettori: larghezza delle voci', () => {
  // Senza browser non si misura: si controlla che le regole che la garantiscono ci siano e vincano.
  const css = readFileSync(new URL('../Esplora.css', import.meta.url), 'utf8');
  const regola = css.match(/\n\.segmenti\.esplora-segmenti button \{([^}]*)\}/)?.[1] ?? '';

  it('una voce non è mai più stretta del suo testo, e almeno 44px (o --voce-min se la riga scorre)', () => {
    expect(regola).toContain('min-width: max-content');
    expect(regola).toContain('flex: 1 0 var(--voce-min, 44px)');
    expect(regola).toContain('white-space: nowrap');
  });

  it('la regola ha due classi: batte `.segmenti button` di global.css, che arriva dopo', () => {
    const globale = readFileSync(new URL('../../styles/global.css', import.meta.url), 'utf8');
    expect(globale).toMatch(/\n\.segmenti button \{\s*flex: 1;/);
    expect(css).not.toMatch(/\n\.esplora-segmenti button \{/);
  });
});
