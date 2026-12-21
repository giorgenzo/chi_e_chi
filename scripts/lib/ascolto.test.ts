import { describe, expect, it } from 'vitest';
import {
  ascolta, cercaCambio, componiSezione, controllaCartella, creaRete, ErroreAscolto, leggiPagina, leggiRss,
  permesso, regoleRobots, validaFonti, type Fonte, type Notizia, type Risposta,
} from './ascolto';
import fontiVere from '../ascolto-fonti.json';
import rss from './fixture/ascolto-rss.xml?raw';
import elenco from './fixture/ascolto-pagina-elenco.html?raw';
import blocchi from './fixture/ascolto-pagina-blocchi.html?raw';
import robots from './fixture/ascolto-robots.txt?raw';

const BASE = 'https://borgofinto.example.org';
const fonteRss: Fonte = { club: 'Borgo Finto', tipo: 'rss', indirizzo: `${BASE}/feed/`, pagine: true };
const fonteElenco: Fonte = {
  club: 'Borgo Finto', tipo: 'pagina', indirizzo: `${BASE}/news/`, link: '^/news/[^/]+-\\d+$', classeTitolo: 'title',
};
const fonteBlocchi: Fonte = {
  club: 'Villa Inventata', tipo: 'pagina', indirizzo: `${BASE}/news-Prima-Squadra.htm`, link: '^/(?!news-)[^/]+\\.htm$',
  classeBlocco: 'pag02', classeTitolo: 'titolo', classeData: 'sottotitolo-data', classeTesto: 'descrizione',
};

const notizia = (titolo: string, testo = ''): Notizia => ({ titolo, testo, data: '2026-11-01', link: `${BASE}/x` });

/** Rete finta: a ogni indirizzo una risposta (o un errore di connessione). Registra richieste e attese. */
function reteFinta(pagine: Record<string, Partial<Risposta> | Error>) {
  const chieste: { url: string; alle: number }[] = [];
  let ora = 1_000_000;
  const rete = creaRete({
    adesso: () => ora,
    attendi: async (ms) => { ora += ms; },
    scarica: async (url) => {
      chieste.push({ url, alle: ora });
      const p = pagine[url];
      if (p instanceof Error) throw p;
      return { stato: p ? 200 : 404, testo: '', ...p };
    },
  });
  return { rete, chieste, indirizzi: () => chieste.map((c) => c.url) };
}

describe('lettura delle fonti', () => {
  it('RSS: titolo, link, data nel fuso di Roma e testo senza tag', () => {
    const n = leggiRss(rss, fonteRss.indirizzo!);
    expect(n).toHaveLength(3);
    expect(n[0]).toMatchObject({
      titolo: 'Mario Esempio è il nuovo allenatore dell’Under 19',
      link: `${BASE}/nuovo-allenatore-u19/`,
      data: '2026-11-17',
    });
    // Le 23:30 UTC sono già il giorno dopo a Roma.
    expect(n[1]).toMatchObject({ titolo: 'Comunicato della società', data: '2026-11-24' });
    expect(n[1].testo).toContain('non è più il D.S. della prima squadra');
    expect(n[1].testo).not.toContain('<p>');
    expect(n[2].testo).toBe('Il nuovo allenatore ospite lascia il campo nel finale.');
  });

  it('pagina a elenco (tipo Montevarchi): link filtrati, data dai dati strutturati se c\'è', () => {
    expect(leggiPagina(elenco, fonteElenco)).toEqual([
      { titolo: 'Nuovo presidente al Borgo Finto', link: `${BASE}/news/nuovo-presidente-12`, data: '2026-12-10', testo: '' },
      { titolo: 'Borgo Finto-Villa Inventata', link: `${BASE}/news/borgo-finto-villa-inventata-11`, data: null, testo: '' },
    ]);
  });

  it('pagina a blocchi (tipo Mezzolara): titolo in .titolo, data in .sottotitolo-data', () => {
    const n = leggiPagina(blocchi, fonteBlocchi);
    expect(n.map((x) => [x.titolo, x.link, x.data])).toEqual([
      ['SALUTO A LUCA PROVA', `${BASE}/saluto-a-luca-prova.htm`, '2026-12-13'],
      ['BORGO FINTO-VILLA INVENTATA: 1-0', `${BASE}/borgo-finto-villa-inventata-1-0.htm`, '2026-11-29'],
    ]);
    expect(n[0].testo).toContain('Il direttore sportivo Luca Prova lascia');
  });
});

describe('filtro: ruolo e parola di cambio nella stessa frase', () => {
  it('trova il cambio nel titolo o nel testo', () => {
    expect(cercaCambio(notizia('Mario Esempio nuovo allenatore dell\'Under 19'))).toEqual(['allenatore', 'nuovo']);
    expect(cercaCambio(notizia('Comunicato', 'Il sig. Luca Prova non è più il D.S. della squadra.')))
      .toEqual(['direttore sportivo', 'non è più']);
    expect(cercaCambio(notizia('Esonerato il tecnico'))).toEqual(['tecnico', 'esonero']);
    expect(cercaCambio(notizia('Comunicato', 'Il presidente ha rassegnato le dimissioni.'))).toEqual(['presidente', 'dimissioni']);
  });

  it('non basta se ruolo e cambio stanno in frasi diverse, o se manca uno dei due', () => {
    expect(cercaCambio(notizia('Comunicato', 'Parla l\'allenatore. Un nuovo sponsor arriva.'))).toBeNull();
    expect(cercaCambio(notizia('Il nuovo pullman della squadra'))).toBeNull();
    expect(cercaCambio(notizia('Intervista all\'allenatore'))).toBeNull();
    expect(cercaCambio(notizia('Nuovo sponsor tecnico per il club'))).toBeNull();
    expect(cercaCambio(notizia('Assemblea generale: nuovo statuto'))).toBeNull();
  });

  it('scarta cronache, programmi e arrivi di giocatori', () => {
    const frase = 'Il nuovo allenatore lascia il campo.';
    expect(cercaCambio(notizia('Borgo Finto-Villa Inventata 2-1', frase))).toBeNull();
    expect(cercaCambio(notizia('Il programma del weekend', 'Settore giovanile: nuovo turno in vista.'))).toBeNull();
    expect(cercaCambio(notizia('Gara di domenica', `Arbitro: Tizio. ${frase}`))).toBeNull();
    expect(cercaCambio(notizia('Ecco il centrocampista Prova', 'Il nuovo acquisto è già a disposizione dell\'allenatore.'))).toBeNull();
    expect(cercaCambio(notizia('Benvenuto Prova', 'Il nuovo centrocampista sarà agli ordini del tecnico Esempio.'))).toBeNull();
  });

  it('scarta gli arrivi anche al plurale e al femminile', () => {
    expect(cercaCambio(notizia('Prova ed Esempio sono due nuove giocatrici', 'Saranno a disposizione anche dello staff: parla il tecnico, che le aspettava come nuove.'))).toBeNull();
    expect(cercaCambio(notizia('Comunicato', 'Il tecnico accoglie due nuovi attaccanti.'))).toBeNull();
    expect(cercaCambio(notizia('Comunicato', 'Per l\'allenatore ecco le nuove calciatrici.'))).toBeNull();
  });

  it('un titolo che dice il cambio di incarico resta, anche se parla di un ex giocatore', () => {
    expect(cercaCambio(notizia('L\'ex attaccante Prova è il nuovo direttore sportivo'))).toEqual(['direttore sportivo', 'nuovo']);
    expect(cercaCambio(notizia('Dopo il 0-3 esonerato l\'allenatore'))).toEqual(['allenatore', 'esonero']);
  });
});

describe('fonti vietate e cartella di uscita', () => {
  it('si ferma se nell\'elenco c\'è una fonte vietata, anche spenta', () => {
    for (const indirizzo of [
      'https://www.lnd.it/seried', 'https://seried.lnd.it/', 'https://www.transfermarkt.it/x', 'https://tuttocampo.it/x',
      'https://www.legaseriea.it/x', 'https://it.linkedin.com/company/x', 'https://www.facebook.com/x', 'https://x.com/x',
    ]) {
      expect(() => validaFonti([{ club: 'Borgo Finto', tipo: 'spenta', indirizzo, motivo: 'prova' }]), indirizzo)
        .toThrow(/vietata/i);
    }
  });

  it('si ferma se una voce è incompleta', () => {
    expect(() => validaFonti([{ club: 'Borgo Finto', tipo: 'spenta' }])).toThrow(ErroreAscolto);
    expect(() => validaFonti([{ club: 'Borgo Finto', tipo: 'rss' }])).toThrow(ErroreAscolto);
    expect(() => validaFonti([{ club: 'Borgo Finto', tipo: 'pagina', indirizzo: BASE }])).toThrow(ErroreAscolto);
  });

  it('l\'elenco vero è valido: 10 fonti accese e nessuna vietata', () => {
    const fonti = validaFonti(fontiVere.fonti);
    expect(fonti.filter((f) => f.tipo !== 'spenta')).toHaveLength(10);
    expect(fonti.filter((f) => f.tipo === 'spenta')).toHaveLength(8);
  });

  it('cartella: serve ASCOLTO_DIR e non dentro un repository git', () => {
    const esiste = (p: string) => p === '/casa/progetto/.git';
    expect(() => controllaCartella(undefined, esiste)).toThrow(/ASCOLTO_DIR/);
    expect(() => controllaCartella('/casa/progetto', esiste)).toThrow(/repository git/);
    expect(() => controllaCartella('/casa/progetto/note/ascolto', esiste)).toThrow(/repository git/);
    expect(() => controllaCartella('/casa/fuori/ascolto', esiste)).not.toThrow();
  });
});

describe('robots.txt', () => {
  const regole = regoleRobots(robots);
  it('vieta i percorsi vietati a tutti o al nostro programma', () => {
    expect(permesso(regole, `${BASE}/feed/`)).toBe(false); // vietato a noi
    expect(permesso(regole, `${BASE}/riservato/a`)).toBe(false); // vietato a tutti, anche dopo "Sitemap"
    expect(permesso(regole, `${BASE}/news/?paged=2`)).toBe(false); // indirizzi con «?»
    expect(permesso(regole, `${BASE}/wp-admin/x`)).toBe(false);
    expect(permesso(regole, `${BASE}/wp-admin/admin-ajax.php`)).toBe(true); // Allow più lungo
    expect(permesso(regole, `${BASE}/news/`)).toBe(true); // il divieto ad AltroProgramma non ci riguarda
    expect(regole.attesaSecondi).toBe(5);
  });

  it('un sito che vieta il percorso viene saltato senza chiedere la pagina', async () => {
    const { rete, indirizzi } = reteFinta({ [`${BASE}/robots.txt`]: { testo: robots } });
    const esito = await ascolta([fonteRss], rete, { visti: {} });
    expect(esito.stati).toEqual([{ club: 'Borgo Finto', esito: 'saltato', dettaglio: expect.stringMatching(/robots/) }]);
    expect(indirizzi()).toEqual([`${BASE}/robots.txt`]);
  });
});

describe('rete', () => {
  const ALTRO = 'https://villa.example.org';
  const altra: Fonte = { club: 'Villa Inventata', tipo: 'rss', indirizzo: `${ALTRO}/feed/` };

  it('errore di connessione: riprova una volta, «non raggiunto», e gli altri club vanno avanti', async () => {
    const { rete, chieste } = reteFinta({
      [`${BASE}/robots.txt`]: new Error('fetch failed'),
      [`${ALTRO}/feed/`]: { testo: rss },
    });
    const esito = await ascolta([fonteRss, altra], rete, { visti: {} });
    expect(esito.stati.map((s) => s.esito)).toEqual(['non raggiunto', 'letto']);
    expect(chieste.filter((c) => c.url === `${BASE}/robots.txt`)).toHaveLength(2);
    expect(JSON.stringify(esito)).not.toMatch(/bloccat/i);
    expect(esito.problemaDiConnessione).toBe(false);
  });

  it('se più di metà dei siti non risponde, avvisa della connessione', async () => {
    const { rete } = reteFinta({ [`${BASE}/robots.txt`]: new Error('x'), [`${ALTRO}/robots.txt`]: new Error('x') });
    const esito = await ascolta([fonteRss, altra], rete, { visti: {} });
    expect(esito.problemaDiConnessione).toBe(true);
  });

  it('almeno 3 secondi tra due richieste allo stesso sito', async () => {
    const { rete, chieste } = reteFinta({ [`${ALTRO}/feed/`]: { testo: rss } });
    await ascolta([altra], rete, { visti: {} });
    expect(chieste).toHaveLength(2);
    expect(chieste[1].alle - chieste[0].alle).toBeGreaterThanOrEqual(3000);
  });

  it('robots assente (404) vale come permesso; un rimando a una fonte vietata non si segue', async () => {
    const { rete, indirizzi } = reteFinta({
      [`${ALTRO}/feed/`]: { stato: 301, destinazione: 'https://www.facebook.com/borgo' },
    });
    const esito = await ascolta([altra], rete, { visti: {} });
    expect(esito.stati[0]).toMatchObject({ esito: 'saltato' });
    expect(indirizzi().some((u) => u.includes('facebook'))).toBe(false);
  });
});

describe('memoria e rilettura', () => {
  const pagine = { [`${BASE}/feed/`]: { testo: rss } };

  it('il secondo lancio non mostra le notizie già viste', async () => {
    const primo = await ascolta([fonteRss], reteFinta(pagine).rete, { visti: {} });
    expect(primo.lette).toBe(3);
    expect(primo.avvisi.map((a) => a.link)).toEqual([`${BASE}/comunicato/`, `${BASE}/nuovo-allenatore-u19/`]);
    expect(Object.keys(primo.visti)).toHaveLength(3);
    const secondo = await ascolta([fonteRss], reteFinta(pagine).rete, { visti: primo.visti });
    expect(secondo.avvisi).toEqual([]);
  });

  it('--dal rilegge anche il già visto, filtra per data, pagina con ?paged e non tocca la memoria', async () => {
    const visti = { [`${BASE}/comunicato/`]: '2026-11-24' };
    const vecchia = rss
      .replace(/17 Nov 2026/, '10 Oct 2026').replace(/23 Nov 2026/, '09 Oct 2026').replace(/29 Nov 2026/, '08 Oct 2026')
      .replaceAll('.example.org/', '.example.org/vecchie/');
    const { rete, indirizzi } = reteFinta({ ...pagine, [`${BASE}/feed/?paged=2`]: { testo: vecchia } });
    const esito = await ascolta([fonteRss], rete, { visti, dal: '2026-11-20' });
    expect(esito.avvisi.map((a) => a.data)).toEqual(['2026-11-24']);
    expect(esito.visti).toEqual(visti);
    // La pagina 2 è tutta più vecchia della data: la 3 non si chiede.
    expect(indirizzi()).toEqual([`${BASE}/robots.txt`, `${BASE}/feed/`, `${BASE}/feed/?paged=2`]);
  });

  it('un nome del club che contiene una parola di cambio si può ignorare dalla fonte', async () => {
    const xml = '<rss><item><title>Settore giovanile Nuova Borgo: ci siamo</title><link>https://borgofinto.example.org/a</link></item></rss>';
    const leggi = async (ignora?: string[]) =>
      (await ascolta([{ ...fonteRss, ignora }], reteFinta({ [`${BASE}/feed/`]: { testo: xml } }).rete, { visti: {} })).avvisi;
    expect(await leggi()).toHaveLength(1);
    expect(await leggi(['nuova borgo'])).toEqual([]);
  });

  it('senza pagine successive non aggiunge «?»', async () => {
    const { rete, indirizzi } = reteFinta(pagine);
    await ascolta([{ ...fonteRss, pagine: false }], rete, { visti: {}, dal: '2026-01-01' });
    expect(indirizzi()).toEqual([`${BASE}/robots.txt`, `${BASE}/feed/`]);
  });

  it('una pagina senza notizie riconosciute è segnalata, non passa per «nessuna novità»', async () => {
    const { rete } = reteFinta({ [`${BASE}/feed/`]: { testo: '<html>manutenzione</html>' } });
    const esito = await ascolta([fonteRss], rete, { visti: {} });
    expect(esito.stati[0].esito).toBe('da controllare');
  });
});

describe('lancio normale: pagine successive e notizie perse', () => {
  const ALTRO = 'https://villa.example.org';
  const indirizzo = (n: number) => (n === 1 ? `${BASE}/feed/` : `${BASE}/feed/?paged=${n}`);
  const link = (id: number) => `${BASE}/n/${id}`;
  const feed = (...id: number[]) => ({
    testo: `<rss>${id.map((i) => `<item><title>Nuovo allenatore ${i}</title><link>${link(i)}</link></item>`).join('')}</rss>`,
  });
  const giaViste = (...id: number[]) => Object.fromEntries(id.map((i) => [link(i), '2026-11-01']));
  const lancia = async (pagine: Record<string, Partial<Risposta> | Error>, visti: Record<string, string>, fonte = fonteRss) => {
    const finta = reteFinta(pagine);
    const esito = await ascolta([fonte], finta.rete, { visti });
    return { ...esito, dettaglio: esito.stati[0].dettaglio, chieste: finta.indirizzi().filter((u) => !u.endsWith('robots.txt')) };
  };
  const PERSE = 'possibili notizie perse';

  it('al primo lancio di un club legge solo la prima pagina, senza segnalare perdite', async () => {
    // La memoria di un altro sito non conta: questo club è nuovo.
    const e = await lancia({ [indirizzo(1)]: feed(3, 2), [indirizzo(2)]: feed(1) }, { [`${ALTRO}/x`]: '2026-11-01' });
    expect(e.chieste).toEqual([indirizzo(1)]);
    expect(e.dettaglio).not.toContain(PERSE);
  });

  it('legge le pagine successive finché trova una notizia già vista', async () => {
    const e = await lancia({ [indirizzo(1)]: feed(6, 5), [indirizzo(2)]: feed(4, 3), [indirizzo(3)]: feed(2, 1) }, giaViste(3));
    expect(e.chieste).toEqual([indirizzo(1), indirizzo(2)]);
    expect(e.avvisi.map((a) => a.link)).toEqual([link(6), link(5), link(4)]);
    expect(e.dettaglio).toBe('3 notizie nuove');
  });

  it('se la prima pagina ne contiene già una vista, si ferma lì', async () => {
    const e = await lancia({ [indirizzo(1)]: feed(3, 2) }, giaViste(2));
    expect(e.chieste).toEqual([indirizzo(1)]);
    expect(e.dettaglio).toBe('1 notizie nuove');
  });

  it('al limite di 8 pagine si ferma e segnala possibili notizie perse', async () => {
    const pagine = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [indirizzo(i + 1), feed(100 - i)]));
    const e = await lancia(pagine, giaViste(1));
    expect(e.chieste).toHaveLength(8);
    expect(e.dettaglio).toBe(`8 notizie nuove; ${PERSE}`);
  });

  it('se il sito non ha altre pagine (404) non si è perso nulla', async () => {
    const e = await lancia({ [indirizzo(1)]: feed(3, 2) }, giaViste(1));
    expect(e.chieste).toEqual([indirizzo(1), indirizzo(2)]);
    expect(e.dettaglio).toBe('2 notizie nuove');
  });

  it('se il sito ripete la stessa pagina, segnala', async () => {
    const e = await lancia({ [indirizzo(1)]: feed(3, 2), [indirizzo(2)]: feed(3, 2) }, giaViste(1));
    expect(e.chieste).toHaveLength(2);
    expect(e.dettaglio).toContain(PERSE);
  });

  it('fonte senza pagine: segnala solo se il club è già noto e sono tutte nuove', async () => {
    const fonte = { ...fonteRss, pagine: false };
    const pagine = { [indirizzo(1)]: feed(3, 2) };
    expect((await lancia(pagine, giaViste(1), fonte)).dettaglio).toBe(`2 notizie nuove; ${PERSE}`);
    expect((await lancia(pagine, giaViste(2), fonte)).dettaglio).toBe('1 notizie nuove');
    expect((await lancia(pagine, {}, fonte)).dettaglio).toBe('2 notizie nuove');
  });

  it('vale anche per le pagine HTML', async () => {
    const e = await lancia({ [fonteElenco.indirizzo!]: { testo: elenco } }, giaViste(1), fonteElenco);
    expect(e.dettaglio).toContain(PERSE);
  });

  it('pagina successiva non raggiunta: non ricorda nulla del club, così al lancio dopo le recupera', async () => {
    const primo = await lancia({ [indirizzo(1)]: feed(4, 3), [indirizzo(2)]: new Error('fetch failed') }, giaViste(1));
    expect(primo.dettaglio).toContain(`${PERSE}, si riprova al prossimo lancio`);
    expect(primo.avvisi).toHaveLength(2);
    expect(primo.visti).toEqual(giaViste(1));
    const secondo = await lancia({ [indirizzo(1)]: feed(4, 3), [indirizzo(2)]: feed(2, 1) }, primo.visti);
    expect(secondo.avvisi.map((a) => a.link)).toEqual([link(4), link(3), link(2)]);
    expect(secondo.dettaglio).toBe('3 notizie nuove');
  });

  it('pagina successiva vietata dal robots: segnala, e ricorda quelle lette', async () => {
    const e = await lancia(
      { [`${BASE}/robots.txt`]: { testo: 'User-agent: *\nDisallow: /*?*' }, [indirizzo(1)]: feed(3, 2) },
      giaViste(1),
    );
    expect(e.chieste).toEqual([indirizzo(1)]);
    expect(e.dettaglio).toContain(PERSE);
    expect(Object.keys(e.visti)).toHaveLength(3);
  });
});

describe('avvisi.md', () => {
  // Composto qui: nel repository non si scrivono indirizzi, nemmeno finti (vedi nessunRecapito.test.ts).
  const recapito = ['info', 'example.org'].join('@');

  it('contiene club, data, titolo, link e parole; mai il testo né un recapito', async () => {
    const conEmail = rss.replace('<title><![CDATA[Comunicato della società]]></title>', `<title>Comunicato ${recapito}</title>`);
    const esito = await ascolta([fonteRss], reteFinta({ [`${BASE}/feed/`]: { testo: conEmail } }).rete, { visti: {} });
    const md = componiSezione(esito, { adesso: new Date('2026-12-21T10:00:00Z') });
    expect(md).toContain('## 21/12/2026, 11:00');
    expect(md).toContain('### Borgo Finto (2)');
    expect(md).toContain(`${BASE}/comunicato/`);
    expect(md).toContain('direttore sportivo, non è più');
    expect(md).not.toContain('Il club informa');
    expect(md).not.toContain(recapito);
  });
});
