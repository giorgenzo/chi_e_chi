import { describe, expect, it } from 'vitest';
import { incarico, indiceDiProva, persona } from './baseDiProva';
import type { PeriodoDaCalciatore, Persona } from './types';
import { confronta, grafoDi, vistaPerPersona, type GrafoRete } from './rete';

// Catena: A e B nello stesso club nel 2020-21; B e C in un altro nel 2022-23; A e C mai insieme.
const catena = () => indiceDiProva({ incarichi: [
  incarico('a', 'x', 'direttore-sportivo', { dalla: '2020-21', alla: '2020-21' }),
  incarico('b', 'x', 'allenatore', { dalla: '2020-21', alla: '2020-21' }),
  incarico('b', 'y', 'allenatore', { dalla: '2022-23', alla: '2022-23' }),
  incarico('c', 'y', 'direttore-sportivo', { dalla: '2022-23' }),
] });
const collegati = (g: GrafoRete) => vistaPerPersona(g).righe.map((r) => r.persona.id);
const giocato = (
  personaId: string, clubId: string, dalla: string, alla = dalla,
): PeriodoDaCalciatore => ({
  id: `car-${personaId}-${clubId}-${dalla}`, personaId, clubId, dalla, alla,
  fonteId: 'f', verificatoIl: '2026-12-01', attendibilita: 'alta',
});
/** Il "come" della prima stagione in comune tra le due Persone. */
const come = (indice: ReturnType<typeof indiceDiProva>, di: string, con: string) =>
  vistaPerPersona(grafoDi(indice, di)!).righe.find((r) => r.persona.id === con)?.comune[0].come;

describe('Rete', () => {
  it('grafo di una persona: persone, club, stagioni e legami con il "come"', () => {
    const g = grafoDi(catena(), 'a')!;
    expect(g.nodi.map((n) => `${n.tipo}:${n.id}`)).toEqual(['persona:a', 'persona:b', 'club:x', 'stagione:2020-21']);
    expect(g.legami.map((l) => [l.personaId, l.clubId, l.stagione, l.come.tipo === 'incarico' && l.come.ruoloId])).toEqual([
      ['a', 'x', '2020-21', 'direttore-sportivo'],
      ['b', 'x', '2020-21', 'allenatore'],
    ]);
  });

  it('catena A-B-C: A conosce B, B conosce A e C, C conosce B', () => {
    const indice = catena();
    expect(collegati(grafoDi(indice, 'a')!)).toEqual(['b']);
    expect(collegati(grafoDi(indice, 'b')!)).toEqual(['c', 'a']); // C ha un incarico oggi
    expect(collegati(grafoDi(indice, 'c')!)).toEqual(['b']);
  });

  it('vista per persona: una riga per collegato, con come si sono conosciuti', () => {
    const [b] = vistaPerPersona(grafoDi(catena(), 'a')!).righe;
    expect(b.stagioniInComune).toBe(1);
    expect(b.comune).toMatchObject([{ club: { id: 'x' }, stagione: '2020-21', come: 'DS e allenatore' }]);
  });

  it('ordine: prima chi ha un incarico oggi, poi più stagioni in comune; filtro Oggi', () => {
    const indice = indiceDiProva({
      persone: [persona('a', 'Aldo', 'Alfa'), persona('b', 'Bruno', 'Beta'), persona('c', 'Carlo', 'Gamma'), persona('d', 'Dino', 'Delta')],
      incarichi: [
        incarico('a', 'x', 'direttore-sportivo', { dalla: '2020-21', alla: '2023-24' }),
        incarico('b', 'x', 'allenatore', { dalla: '2020-21', alla: '2023-24' }),
        incarico('c', 'x', 'scouting-prima-squadra', { dalla: '2023-24', alla: '2023-24' }),
        incarico('c', 'y', 'allenatore'),
        incarico('d', 'x', 'scouting-prima-squadra', { dalla: '2022-23', alla: '2023-24' }),
      ],
    });
    const g = grafoDi(indice, 'a')!;
    expect(collegati(g)).toEqual(['c', 'b', 'd']);
    const oggi = vistaPerPersona(g, 'oggi');
    expect(oggi.righe.map((r) => r.persona.id)).toEqual(['c']);
    expect(oggi.totale).toBe(3);
  });

  it('persona senza collegamenti, persona sconosciuta', () => {
    const indice = indiceDiProva({ incarichi: [incarico('a', 'x', 'allenatore')] });
    expect(vistaPerPersona(grafoDi(indice, 'a')!)).toMatchObject({ totale: 0, righe: [] });
    expect(grafoDi(indice, 'nessuno')).toBeUndefined();
  });

  it('dalla carriera da calciatore: stesso club e stessa stagione, "compagni di squadra"', () => {
    const indice = indiceDiProva({ carriere: [
      giocato('a', 'x', '2001-02', '2003-04'), giocato('b', 'x', '2003-04', '2005-06'), giocato('c', 'y', '2003-04'),
    ] });
    const [b, ...altri] = vistaPerPersona(grafoDi(indice, 'a')!).righe;
    expect(altri).toEqual([]); // c era in un altro club
    expect(b).toMatchObject({ persona: { id: 'b' }, stagioniInComune: 1 });
    expect(b.comune).toMatchObject([{ club: { id: 'x' }, stagione: '2003-04', come: 'compagni di squadra' }]);
  });

  it('carriera e incarichi insieme: "calciatore e allenatore", visto dalle due parti', () => {
    const indice = indiceDiProva({
      carriere: [giocato('a', 'x', '2010-11')],
      incarichi: [incarico('b', 'x', 'allenatore', { dalla: '2010-11', alla: '2010-11' })],
    });
    expect(come(indice, 'a', 'b')).toBe('calciatore e allenatore');
    expect(come(indice, 'b', 'a')).toBe('allenatore e calciatore');
  });

  it('il "come": nomi brevi, stesso ruolo, due ruoli nella stessa stagione', () => {
    const passato = { dalla: '2010-11', alla: '2010-11' };
    const indice = indiceDiProva({
      persone: ['a', 'b', 'c', 'd'].map((id) => persona(id, id, id)),
      incarichi: [
        incarico('a', 'x', 'scouting-prima-squadra', passato),
        incarico('b', 'x', 'scouting-settore-giovanile', passato),
        incarico('c', 'x', 'direttore-generale', passato),
        incarico('d', 'x', 'direttore-sportivo', passato),
        incarico('d', 'x', 'allenatore', passato),
      ],
    });
    expect(come(indice, 'a', 'b')).toBe('entrambi: scout');
    expect(come(indice, 'a', 'c')).toBe('scout e direttore generale');
    expect(come(indice, 'a', 'd')).toBe('scout e DS/allenatore');
  });

  it('omonimi: due Persone con lo stesso nome restano distinte per id', () => {
    const indice = indiceDiProva({
      persone: [
        persona('a', 'Aldo', 'Alfa'), persona('z', 'Zeno', 'Zeta'),
        persona('o2', 'Mino', 'Uguale'), persona('o1', 'Mino', 'Uguale'),
      ],
      incarichi: [
        incarico('a', 'x', 'direttore-sportivo'),
        incarico('o1', 'x', 'allenatore'),
        incarico('o2', 'x', 'scouting-prima-squadra'),
        incarico('o2', 'y', 'allenatore', { dalla: '2015-16', alla: '2015-16' }),
      ],
      carriere: [giocato('o1', 'y', '2001-02'), giocato('z', 'y', '2001-02')],
    });
    expect(collegati(grafoDi(indice, 'a')!)).toEqual(['o1', 'o2']); // due righe, a parità di nome in ordine di id
    expect(collegati(grafoDi(indice, 'z')!)).toEqual(['o1']); // ha giocato con uno solo dei due
  });

  it('la vista usa solo il grafo che riceve, non ricalcola dagli incarichi', () => {
    const aMano: GrafoRete = {
      centroId: 'uno',
      nodi: [
        { tipo: 'persona', id: 'uno', persona: persona('uno', 'Uno', 'Primo') },
        { tipo: 'persona', id: 'due', persona: persona('due', 'Due', 'Secondo') },
        { tipo: 'club', id: 'z', club: { id: 'z', nome: 'Zeta', citta: 'Zeta', paeseId: 'it' }, inDemo: false },
        { tipo: 'stagione', id: '2001-02' },
      ],
      legami: ['uno', 'due'].map((personaId) => ({ personaId, clubId: 'z', stagione: '2001-02', come: { tipo: 'calciatore' } })),
    };
    expect(vistaPerPersona(aMano).righe).toMatchObject([{ persona: { id: 'due' }, comune: [{ come: 'compagni di squadra' }] }]);
  });
});

describe('Confronto', () => {
  it('nessun club in comune, ma una conoscenza in comune', () => {
    const r = confronta(catena(), 'a', 'c')!;
    expect(r.inComune).toEqual([]);
    expect(r.conoscenze.map((x) => x.persona.id)).toEqual(['b']);
    expect(r.conoscenze[0].conA[0].club.id).toBe('x');
    expect(r.conoscenze[0].conB[0].club.id).toBe('y');
  });

  it('club e stagioni in comune con i ruoli di ciascuno', () => {
    expect(confronta(catena(), 'a', 'b')!.inComune).toMatchObject([
      { club: { id: 'x' }, stagione: '2020-21', a: [{ ruoloId: 'direttore-sportivo' }], b: [{ ruoloId: 'allenatore' }] },
    ]);
  });

  it('i ruoli in più entrano nel Confronto, con il loro ruolo (decisione n. 54)', () => {
    const indice = indiceDiProva({ incarichi: [
      incarico('a', 'x', 'direttore-generale'), incarico('b', 'x', 'allenatore'), incarico('c', 'x', 'direttore-sportivo'),
    ] });
    const r = confronta(indice, 'a', 'b')!;
    expect(r.inComune).toMatchObject([
      { club: { id: 'x' }, stagione: '2026-27', a: [{ ruoloId: 'direttore-generale', ruolo: 'Direttore generale' }] },
    ]);
    expect(r.conoscenze.map((x) => x.persona.id)).toEqual(['c']);
    expect(r.conoscenze[0].conA[0].come).toBe('direttore generale e DS');
    expect(r.conoscenze[0].conB[0].come).toBe('allenatore e DS');
  });

  it('club in comune anche dalla carriera da calciatore', () => {
    const indice = indiceDiProva({
      carriere: [giocato('a', 'y', '2004-05'), giocato('b', 'y', '2004-05')],
    });
    expect(confronta(indice, 'a', 'b')!.inComune).toMatchObject([
      { club: { id: 'y' }, stagione: '2004-05', a: [{ tipo: 'calciatore' }], b: [{ tipo: 'calciatore' }] },
    ]);
  });

  it('nessun punto in comune: né club né conoscenze', () => {
    const indice = indiceDiProva({
      incarichi: [incarico('a', 'x', 'allenatore')],
      carriere: [giocato('b', 'y', '2004-05')],
    });
    expect(confronta(indice, 'a', 'b')).toMatchObject({ inComune: [], conoscenze: [] });
  });

  it('stessa persona o persona sconosciuta: niente confronto', () => {
    expect(confronta(catena(), 'a', 'a')).toBeUndefined();
    expect(confronta(catena(), 'a', 'nessuno')).toBeUndefined();
  });
});

/** 50 club, dieci stagioni di incarichi e venti di carriere: persone e club sintetici, sempre uguali. */
function datiGrandi() {
  const stagione = (anno: number) => `${anno}-${String((anno + 1) % 100).padStart(2, '0')}`;
  const club = Array.from({ length: 50 }, (_, i) => ({ id: `k${i}`, nome: `Club ${i}`, citta: 'C', paeseId: 'it' }));
  const persone: Persona[] = Array.from({ length: 2000 }, (_, i) => persona(`p${i}`, `N${i}`, `C${i}`));
  const ruoli = ['direttore-generale', 'direttore-sportivo', 'allenatore', ...Array(12).fill('scouting-prima-squadra')];
  let n = 0;
  const prossima = () => persone[(n++ * 7) % persone.length].id;
  const incarichi = club.flatMap((c) => Array.from({ length: 10 }, (_, a) => 2017 + a).flatMap((anno) =>
    ruoli.map((r) => incarico(prossima(), c.id, r, { dalla: stagione(anno), alla: stagione(anno) }))));
  const carriere = persone.flatMap((p, i) => [0, 1, 2].map((j) =>
    giocato(p.id, `k${(i + j * 17) % 50}`, stagione(1996 + j * 6), stagione(1999 + j * 6))));
  return indiceDiProva({ club, persone, incarichi, carriere });
}

describe('Tempi su 50 club', () => {
  const indice = datiGrandi();
  const durata = (f: () => unknown) => {
    const da = performance.now();
    f();
    return performance.now() - da;
  };

  it('Rete sotto 100 ms', () => {
    expect(vistaPerPersona(grafoDi(indice, 'p0')!).totale).toBeGreaterThan(20);
    expect(durata(() => vistaPerPersona(grafoDi(indice, 'p0')!))).toBeLessThan(100);
  });

  it('Confronto sotto 100 ms', () => {
    expect(confronta(indice, 'p0', 'p7')!.conoscenze.length).toBeGreaterThan(0);
    expect(durata(() => confronta(indice, 'p0', 'p7'))).toBeLessThan(100);
  });
});
