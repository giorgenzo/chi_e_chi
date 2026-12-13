import { describe, expect, it } from 'vitest';
import { incarico, indiceDiProva, persona } from './baseDiProva';
import { confronta, grafoDi, vistaPerPersona, type GrafoRete } from './rete';

// Catena: A e B nello stesso club nel 2020-21; B e C in un altro nel 2022-23; A e C mai insieme.
const catena = () => indiceDiProva({ incarichi: [
  incarico('a', 'x', 'direttore-sportivo', { dalla: '2020-21', alla: '2020-21' }),
  incarico('b', 'x', 'allenatore', { dalla: '2020-21', alla: '2020-21' }),
  incarico('b', 'y', 'allenatore', { dalla: '2022-23', alla: '2022-23' }),
  incarico('c', 'y', 'direttore-sportivo', { dalla: '2022-23' }),
] });
const collegati = (g: GrafoRete) => vistaPerPersona(g).righe.map((r) => r.persona.id);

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
    expect(b.comune).toMatchObject([{ club: { id: 'x' }, stagione: '2020-21', come: 'Direttore sportivo e Allenatore prima squadra' }]);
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

  it('i ruoli in più non entrano nel Confronto (restano nella Rete)', () => {
    const indice = indiceDiProva({ incarichi: [incarico('a', 'x', 'direttore-generale'), incarico('b', 'x', 'allenatore')] });
    expect(confronta(indice, 'a', 'b')!.inComune).toEqual([]);
    expect(vistaPerPersona(grafoDi(indice, 'a')!).totale).toBe(1);
  });

  it('stessa persona o persona sconosciuta: niente confronto', () => {
    expect(confronta(catena(), 'a', 'a')).toBeUndefined();
    expect(confronta(catena(), 'a', 'nessuno')).toBeUndefined();
  });
});
