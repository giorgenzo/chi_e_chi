import { describe, expect, it } from 'vitest';
import type { FileClassifica, FileClub } from '../../src/data/formatoFile';
import { unisciClub } from '../../src/data/caricaDemo';
import clubBase from '../../src/data/demo/club.json';
import clubReali from '../../src/data/demo/club-reali.json';
import vociFile from '../classifica-voci.json';
import {
  controllaCorrezioni, controllaEAbbina, dataVersione, ErroreClassifica, leggiTabella, linkVersione, scaricaClassifica, scaricaTutte, testo, trovaSezione,
  type Chiedi, type ContiVerificati, type RigaWiki, type Sezione, type VoceClassifica,
} from './classifica';
import serieA from './fixture/serie-a-porzione.html?raw';
import serieD from './fixture/serie-d-porzione.html?raw';

const VOCI = (vociFile as unknown as { voci: VoceClassifica[] }).voci;
const CLUB = unisciClub(clubBase as FileClub, clubReali as FileClub);
/**
 * Voci senza istantanea: il 23/12/2026 la fonte non superava i controlli (`--salta-errori`).
 * Quando lo script riesce a scriverle, vanno tolte da qui.
 */
const SENZA_ISTANTANEA = ['serie-d-c.json', 'serie-d-f.json'];
const CON_ISTANTANEA = VOCI.filter((v) => !SENZA_ISTANTANEA.includes(v.file));

/** Voce di prova sulla porzione di Serie A salvata (5 club, con tre squadre a pari merito al 2° posto). */
const voceA: VoceClassifica = {
  file: 'prova.json', competizioneId: 'serie-a', titolo: 'Serie A 2026-2027', sezione: ['Classifica'], clubAttesi: 5,
  corrispondenze: { Lazio: 'lazio', Roma: 'roma', Inter: 'inter', Milan: 'milan', Como: 'como' },
};
const clubA = ['lazio', 'roma', 'inter', 'milan', 'como'];

/** Si aspetta un ErroreClassifica con un messaggio che contiene il testo indicato. */
function fallisceCon(f: () => unknown, atteso: RegExp) {
  try {
    f();
  } catch (e) {
    expect(e).toBeInstanceOf(ErroreClassifica);
    expect((e as Error).message).toMatch(atteso);
    return;
  }
  throw new Error('doveva fermarsi');
}

describe('lettura della tabella di Wikipedia (fixture salvata, senza rete)', () => {
  it('legge posizione, nome, punti, giocate, V-N-P dalla Serie A', () => {
    const righe = leggiTabella(serieA, 'Serie A 2026-2027');
    expect(righe).toHaveLength(5);
    expect(righe[0]).toEqual({ posizione: 1, nome: 'Lazio', punti: 36, giocate: 14, vinte: 11, pareggiate: 3, perse: 0 });
    expect(righe.map((r) => r.posizione)).toEqual([1, 2, 2, 2, 5]);
  });

  it('legge anche i nomi senza link (Serie D) e le entità HTML', () => {
    const righe = leggiTabella(serieD, 'Serie D');
    expect(righe.map((r) => r.nome)).toEqual(['Alessandria', 'Chisola', 'Biellese']);
    expect(testo('A&#160;B&amp;C &nbsp; D')).toBe('A B&C D');
  });

  it('penalizzazione scritta accanto al nome', () => {
    const conPenalita = serieA.replace('>Como</a>', '>Como</a><sup>(-2)</sup>').replace('<td><b>29</b></td>', '<td><b>27</b></td>');
    const como = leggiTabella(conPenalita, 'x').find((r) => r.nome === 'Como')!;
    expect(como.penalita).toBe(2);
    expect(como.punti).toBe(27);
  });

  it('si ferma se la tabella non c\'è o non ha le colonne attese', () => {
    fallisceCon(() => leggiTabella('<p>Nessuna tabella</p>', 'Serie A 2026-2027'), /Serie A 2026-2027.*tabella di classifica/);
    fallisceCon(() => leggiTabella(serieA.replace('<abbr title="Punti">Pt</abbr>', 'Xx'), 'Serie A 2026-2027'), /tabella di classifica/);
  });

  it('si ferma se una riga ha un numero di celle diverso', () => {
    fallisceCon(() => leggiTabella(serieA.replace('<td>+20\n</td>', ''), 'x'), /celle invece di/);
  });
});

describe('sezioni della voce', () => {
  const sezioni: Sezione[] = [
    { index: '1', level: '2', line: 'Girone A' }, { index: '2', level: '3', line: 'Classifica' }, { index: '3', level: '3', line: 'Risultati' },
    { index: '4', level: '2', line: 'Girone B' }, { index: '5', level: '3', line: 'Classifica' },
    { index: '6', level: '2', line: 'Statistiche' }, { index: '7', level: '3', line: 'Classifica marcatori' },
  ];

  it('segue il percorso dei titoli', () => {
    expect(trovaSezione(sezioni, ['Girone A', 'Classifica'], 'v')).toBe('2');
    expect(trovaSezione(sezioni, ['Girone B', 'Classifica'], 'v')).toBe('5');
  });

  it('si ferma se la sezione manca o è ambigua, dicendo quale', () => {
    fallisceCon(() => trovaSezione(sezioni, ['Girone C', 'Classifica'], 'Serie D 2026-2027 (gironi A-B-C)'), /Serie D 2026-2027 \(gironi A-B-C\).*«Girone C»/);
    fallisceCon(() => trovaSezione(sezioni, ['Statistiche', 'Classifica'], 'v'), /«Statistiche» ▸ «Classifica»/);
    fallisceCon(() => trovaSezione(sezioni, ['Classifica'], 'v'), /2 sezioni/);
  });
});

describe('controlli e corrispondenza dei nomi', () => {
  const righe = () => leggiTabella(serieA, 'Serie A 2026-2027');

  it('abbina i nomi, tiene l\'ordine della tabella e rinumera le posizioni 1…N', () => {
    const { righe: r, avvisi } = controllaEAbbina(voceA, righe(), clubA);
    expect(r.map((x) => [x.clubId, x.posizione, x.punti, x.giocate])).toEqual([
      ['lazio', 1, 36, 14], ['roma', 2, 33, 14], ['inter', 3, 33, 14], ['milan', 4, 33, 14], ['como', 5, 29, 14],
    ]);
    expect(avvisi).toEqual([]);
  });

  it('tre club a pari punti con la stessa posizione nella fonte escono 2, 3, 4', () => {
    const fonte = righe();
    expect(fonte.slice(1, 4).map((x) => [x.posizione, x.punti])).toEqual([[2, 33], [2, 33], [2, 33]]);
    expect(controllaEAbbina(voceA, fonte, clubA).righe.slice(1, 4).map((x) => x.posizione)).toEqual([2, 3, 4]);
  });

  it('si ferma se un nome non è nella tabella di corrispondenza', () => {
    const { Como: _, ...senzaComo } = voceA.corrispondenze;
    fallisceCon(() => controllaEAbbina({ ...voceA, corrispondenze: senzaComo }, righe(), clubA), /«Como» non è nella tabella di corrispondenza/);
  });

  it('si ferma se il club abbinato non partecipa o manca dalla classifica', () => {
    fallisceCon(() => controllaEAbbina(voceA, righe(), ['lazio', 'roma', 'inter', 'milan']), /"como".*non partecipa/);
    fallisceCon(() => controllaEAbbina(voceA, righe(), [...clubA, 'parma']), /"parma".*non compare/);
  });

  it('si ferma se il numero di club non è quello atteso', () => {
    fallisceCon(() => controllaEAbbina({ ...voceA, clubAttesi: 20 }, righe(), clubA), /5 club, ne aspettavo 20/);
  });

  it('si ferma se i punti non sono 3 × V + N', () => {
    const r = righe();
    r[4] = { ...r[4], punti: 28 };
    fallisceCon(() => controllaEAbbina(voceA, r, clubA), /punti di «Como» non tornano.*28.*3 × 9 \+ 2 = 29/);
  });

  it('penalizzazione solo se indicata nella tabella della fonte: poi i conti tornano e viene segnalata', () => {
    const r = righe();
    r[4] = { ...r[4], punti: 27, penalita: 2 };
    expect(controllaEAbbina(voceA, r, clubA).penalizzazioni).toEqual(['«Como»: 2 punti di penalizzazione']);
  });

  it('correzione dichiarata: si applica solo finché la fonte riporta quel numero', () => {
    const r = righe();
    r[4] = { ...r[4], punti: 28 };
    const voce = { ...voceA, correzioni: { Como: { inTabella: 28, punti: 29, motivo: 'prova' } } };
    const esito = controllaEAbbina(voce, r, clubA);
    expect(esito.righe[4].punti).toBe(29);
    expect(esito.correzioni).toEqual(['«Como»: 29 punti invece dei 28 della voce (prova)']);
    // La voce viene sistemata: la correzione non si applica più e lo script lo dice.
    const dopo = controllaEAbbina(voce, righe(), clubA);
    expect(dopo.righe[4].punti).toBe(29);
    expect(dopo.correzioni).toEqual([]);
    expect(dopo.avvisi[0]).toMatch(/Como.*non si applica più/);
    // Un altro numero sbagliato ferma lo script come sempre.
    r[4] = { ...r[4], punti: 27 };
    fallisceCon(() => controllaEAbbina(voce, r, clubA), /non tornano/);
  });

  /** «Como», 5ª riga: 29 punti in 14 giocate, ma nella voce vittorie e pareggi non li danno. */
  const conContiSbagliati = () => {
    const r = righe();
    r[4] = { ...r[4], vinte: 8 };
    return r;
  };
  const verificati: ContiVerificati = {
    contiVerificati: true, inTabella: 29, giocate: 14, posizione: 5, motivo: 'prova',
    fonti: ['https://uno.example/c', 'https://due.example/c'],
  };
  const conVerificati = (c: Partial<ContiVerificati> = {}) => ({ ...voceA, correzioni: { Como: { ...verificati, ...c } } });

  it('conti verificati: il controllo dei punti si salta per quella sola riga e punti e giocate restano', () => {
    fallisceCon(() => controllaEAbbina(voceA, conContiSbagliati(), clubA), /punti di «Como» non tornano/);
    const esito = controllaEAbbina(conVerificati(), conContiSbagliati(), clubA);
    expect(esito.righe[4]).toEqual({ clubId: 'como', posizione: 5, punti: 29, giocate: 14 });
    expect(esito.correzioni[0]).toMatch(/Como.*29 punti, 14 giocate e posizione 5 confermati.*uno\.example.*due\.example/);
    const due = conContiSbagliati();
    due[0] = { ...due[0], vinte: 0 };
    fallisceCon(() => controllaEAbbina(conVerificati(), due, clubA), /punti di «Lazio» non tornano/);
  });

  it('conti verificati: non si applica più se cambiano i punti, le giocate o la posizione', () => {
    for (const c of [{ inTabella: 30 }, { giocate: 15 }, { posizione: 4 }]) {
      fallisceCon(() => controllaEAbbina(conVerificati(c), conContiSbagliati(), clubA), /non tornano.*non si applica più/);
      expect(controllaEAbbina(conVerificati(c), righe(), clubA).avvisi[0]).toMatch(/Como.*non si applica più/);
    }
    // La voce si sistema a parità di punti: resta valida, ma lo script dice che si può togliere.
    expect(controllaEAbbina(conVerificati(), righe(), clubA).avvisi[0]).toMatch(/si può togliere/);
  });

  it('conti verificati con V/N/P dalle fonti: si usano e il controllo si fa', () => {
    expect(controllaEAbbina(conVerificati({ vnp: { vinte: 9, pareggiate: 2, perse: 3 } }), conContiSbagliati(), clubA).avvisi).toEqual([]);
    fallisceCon(() => controllaEAbbina(conVerificati({ vnp: { vinte: 8, pareggiate: 2, perse: 4 } }), conContiSbagliati(), clubA), /non tornano/);
  });

  it('una correzione nuova vuole motivo e due fonti di domini diversi, nessuna esclusa', () => {
    const conFonti = (...fonti: string[]) => () => controllaCorrezioni([conVerificati({ fonti })]);
    expect(conFonti('https://www.uno.example/a', 'https://due.example/b')).not.toThrow();
    fallisceCon(conFonti(), /almeno due indirizzi di domini diversi/);
    fallisceCon(conFonti('https://uno.example/a'), /almeno due/);
    fallisceCon(conFonti('https://www.uno.example/a', 'https://sport.uno.example/b'), /almeno due/);
    fallisceCon(conFonti('https://uno.example/a', 'due.example'), /non è un indirizzo web/);
    for (const esclusa of [
      'https://www.fotmob.com/x', 'https://it.whoscored.com/x', 'https://theanalyst.com/x', 'https://seriecnd.lnd.it/x',
      'https://www.transfermarkt.it/x', 'https://www.tuttocampo.it/x', 'https://www.legab.it/x', 'https://www.seriec.com/x',
    ]) fallisceCon(conFonti('https://uno.example/a', esclusa), /non si può dichiarare/);
    fallisceCon(() => controllaCorrezioni([conVerificati({ motivo: ' ' })]), /manca il motivo/);
    fallisceCon(() => controllaCorrezioni([{ ...voceA, correzioni: { Como: { inTabella: 28, punti: 29, motivo: 'prova' } } }]), /almeno due/);
  });

  it('le correzioni di scripts/classifica-voci.json sono in regola', () => {
    expect(() => controllaCorrezioni(VOCI)).not.toThrow();
  });

  it('senza correzione dichiarata, punti che non tornano fermano lo script', () => {
    const r = righe();
    r[4] = { ...r[4], punti: 28 };
    fallisceCon(() => controllaEAbbina(voceA, r, clubA), /Va corretta la fonte/);
  });

  it('si ferma se le posizioni hanno buchi o parità a punti diversi', () => {
    const buco = righe().map((x, i): RigaWiki => (i === 4 ? { ...x, posizione: 6 } : x));
    fallisceCon(() => controllaEAbbina(voceA, buco, clubA), /posizione 6 di «Como» fuori ordine/);
    const parita = righe().map((x, i): RigaWiki => (i === 4 ? { ...x, posizione: 2 } : x));
    fallisceCon(() => controllaEAbbina(voceA, parita, clubA), /fuori ordine/);
  });

  it('G ≠ V + N + P non ferma, ma finisce tra le cose da controllare', () => {
    const voceD: VoceClassifica = { ...voceA, titolo: 'D', clubAttesi: 3, corrispondenze: { Alessandria: 'alessandria', Chisola: 'chisola', Biellese: 'biellese' } };
    const { avvisi } = controllaEAbbina(voceD, leggiTabella(serieD, 'D'), ['alessandria', 'chisola', 'biellese']);
    expect(avvisi).toEqual(['«Alessandria»: giocate 15, ma V + N + P = 16 (controlla la voce)']);
  });
});

describe('scaricamento con API finta (nessuna rete)', () => {
  /** Risponde come l'API MediaWiki con la fixture di Serie A; `come` cambia le risposte. */
  const apiFinta = (come: { mancante?: boolean; redirect?: boolean; sezioni?: Sezione[] } = {}): Chiedi => async (p) => {
    if (p.action === 'query') {
      return { query: { pages: [come.mancante
        ? { title: p.titles, missing: true }
        : { title: p.titles, redirect: come.redirect, revisions: [{ revid: 123456, timestamp: '2026-12-07T23:30:00Z' }] }] } };
    }
    if (p.prop === 'sections') return { parse: { sections: come.sezioni ?? [{ index: '10', level: '2', line: 'Classifica' }] } };
    if (p.prop === 'text') {
      expect(p.oldid).toBe('123456'); // legge la stessa versione di cui salva il revid
      expect(p.section).toBe('10');
      return { parse: { text: serieA } };
    }
    throw new Error('richiesta inattesa');
  };

  it('scrive il file con righe e attribuzione completa (link alla versione, licenza)', async () => {
    const { file } = await scaricaClassifica(apiFinta(), voceA, '2026-27', clubA);
    expect(file.righe).toHaveLength(5);
    expect(file.attribuzione).toEqual({
      fonte: 'Wikipedia in italiano',
      titolo: 'Serie A 2026-2027',
      url: 'https://it.wikipedia.org/w/index.php?title=Serie_A_2026-2027&oldid=123456',
      revid: 123456,
      dataVersione: '2026-12-08', // 23:30 UTC = 00:30 a Roma
      licenza: 'CC BY-SA 4.0',
      licenzaUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.it',
    });
    expect(file.attribuzione.segnaposto).toBeUndefined();
    expect(file._nota).toMatch(/CC BY-SA 4\.0/);
  });

  it('si ferma con un messaggio chiaro se la voce non esiste o è un redirect', async () => {
    await expect(scaricaClassifica(apiFinta({ mancante: true }), voceA, '2026-27', clubA)).rejects.toThrow(/La voce «Serie A 2026-2027» non esiste/);
    await expect(scaricaClassifica(apiFinta({ redirect: true }), voceA, '2026-27', clubA)).rejects.toThrow(/redirect/);
  });

  it('si ferma se la sezione Classifica non c\'è', async () => {
    await expect(scaricaClassifica(apiFinta({ sezioni: [{ index: '1', level: '2', line: 'Risultati' }] }), voceA, '2026-27', clubA))
      .rejects.toThrow(/manca la sezione «Classifica»/);
  });

  it('link alla versione e data nel fuso di Roma', () => {
    expect(linkVersione('Serie D 2026-2027 (gironi A-B-C)', 7)).toBe('https://it.wikipedia.org/w/index.php?title=Serie_D_2026-2027_(gironi_A-B-C)&oldid=7');
    expect(dataVersione('2026-06-30T22:30:00Z')).toBe('2026-07-01');
  });
});

describe('tutte le voci', () => {
  /** La voce «rotta» ha un nome senza corrispondenza: non supera i controlli. */
  const rotta: VoceClassifica = { ...voceA, file: 'rotta.json', corrispondenze: {} };
  const api: Chiedi = async (p) => {
    if (p.action === 'query') return { query: { pages: [{ title: p.titles, revisions: [{ revid: 1, timestamp: '2026-12-07T12:00:00Z' }] }] } };
    if (p.prop === 'sections') return { parse: { sections: [{ index: '1', level: '2', line: 'Classifica' }] } };
    return { parse: { text: serieA } };
  };

  it('di norma è tutto o niente: al primo errore si ferma', async () => {
    await expect(scaricaTutte(api, [voceA, rotta, voceA], '2026-27', () => clubA)).rejects.toThrow(/corrispondenza/);
  });

  it('con saltaErrori salta e segnala la voce che non torna, e scarica le altre', async () => {
    const dopo = { ...voceA, file: 'dopo.json' };
    const { pronte, saltate } = await scaricaTutte(api, [voceA, rotta, dopo], '2026-27', () => clubA, { saltaErrori: true });
    expect(pronte.map((p) => p.voce.file)).toEqual(['prova.json', 'dopo.json']);
    expect(saltate).toHaveLength(1);
    expect(saltate[0].voce.file).toBe('rotta.json');
    expect(saltate[0].motivo).toMatch(/«Lazio» non è nella tabella di corrispondenza/);
  });

  it('una correzione dichiarata senza le due fonti ferma tutto, anche con saltaErrori', async () => {
    const senzaFonti = { ...voceA, correzioni: { Como: { inTabella: 28, punti: 29, motivo: 'prova' } } };
    await expect(scaricaTutte(api, [voceA, senzaFonti], '2026-27', () => clubA, { saltaErrori: true }))
      .rejects.toThrow(/almeno due/);
  });

  it('con saltaErrori un errore di programma si lancia lo stesso', async () => {
    const guasta: Chiedi = async () => { throw new TypeError('guasto'); };
    await expect(scaricaTutte(guasta, [voceA], '2026-27', () => clubA, { saltaErrori: true })).rejects.toThrow(TypeError);
  });
});

describe('istantanee salvate nel repository', () => {
  const file = import.meta.glob<FileClassifica>('../../src/data/demo/classifiche/*.json', { eager: true, import: 'default' });

  it('una per voce, nessuna con segnaposto, con revid, link alla versione e licenza', () => {
    expect(Object.keys(file).map((k) => k.split('/').pop()).sort()).toEqual(CON_ISTANTANEA.map((v) => v.file).sort());
    for (const k of Object.values(file)) {
      const a = k.attribuzione;
      expect(a.segnaposto, k.competizioneId).toBeUndefined();
      expect(a.revid).toBeGreaterThan(0);
      expect(a.url).toBe(linkVersione(a.titolo, a.revid!));
      expect(a.licenza).toBe('CC BY-SA 4.0');
      expect(k._nota).toMatch(/CC BY-SA 4\.0/);
    }
  });

  it('numero di club atteso, posizioni 1…N, tutti i club della competizione', () => {
    for (const voce of CON_ISTANTANEA) {
      const k = file[`../../src/data/demo/classifiche/${voce.file}`];
      expect(k.attribuzione.titolo).toBe(voce.titolo);
      expect(k.righe).toHaveLength(voce.clubAttesi);
      expect(k.righe.map((r) => r.posizione), voce.file).toEqual(k.righe.map((_, i) => i + 1));
      const attesi = CLUB.partecipazioni.filter((p) => p.competizioneId === voce.competizioneId && p.gironeId === voce.gironeId).map((p) => p.clubId);
      expect(new Set(k.righe.map((r) => r.clubId))).toEqual(new Set(attesi));
    }
  });
});
