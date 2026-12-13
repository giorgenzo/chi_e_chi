import { describe, expect, it } from 'vitest';
import { incarico, indiceDiProva } from './baseDiProva';
import { carriera, situazione, voceStorico } from './profilo';
import type { PeriodoDaCalciatore } from './types';

const periodo = (id: string, personaId: string, clubId: string, dalla: string, alla: string): PeriodoDaCalciatore =>
  ({ id, personaId, clubId, dalla, alla, fonteId: 'f', verificatoIl: '2026-12-01', attendibilita: 'media' });

describe('Profilo: incarico di oggi o ultimo incarico', () => {
  it('con un incarico in corso c\'è "oggi" e non "ultimo"; lo Storico va dal più recente', () => {
    const s = situazione(indiceDiProva({
      incarichi: [
        incarico('a', 'x', 'allenatore', { dalla: '2019-20', alla: '2021-22' }),
        incarico('a', 'y', 'direttore-sportivo', { dalla: '2024-25' }),
        incarico('a', 'x', 'scouting-prima-squadra', { dalla: '2022-23', alla: '2023-24' }),
      ],
    }), 'a');
    expect(s.attuale).toMatchObject({ ruolo: 'Direttore sportivo', club: { nome: 'Ipsilon' }, dalla: '2024-25' });
    expect(s.ultimo).toBeUndefined();
    expect(s.storico.map((v) => v.dalla)).toEqual(['2022-23', '2019-20']);
  });

  it('senza incarico in corso c\'è l\'ultimo, che sta anche nello Storico', () => {
    const s = situazione(indiceDiProva({
      incarichi: [
        incarico('a', 'x', 'allenatore', { dalla: '2019-20', alla: '2021-22' }),
        incarico('a', 'y', 'allenatore', { dalla: '2024-25', alla: '2024-25' }),
      ],
    }), 'a');
    expect(s.attuale).toBeUndefined();
    expect(s.ultimo).toMatchObject({ dalla: '2024-25', club: { nome: 'Ipsilon' } });
    expect(s.storico[0]).toEqual(s.ultimo);
  });

  it('un incarico concluso in questa stagione non è quello di oggi', () => {
    const s = situazione(indiceDiProva({
      incarichi: [incarico('a', 'x', 'allenatore', { dalla: '2025-26', alla: '2026-27', fine: '2026-10-02' })],
    }), 'a');
    expect(s.attuale).toBeUndefined();
    expect(s.ultimo).toMatchObject({ fine: '2026-10-02' });
  });

  it('un club fuori dalla demo resta nello Storico, segnato come tale', () => {
    const indice = indiceDiProva({
      club: [{ id: 'z', nome: 'Zeta', citta: 'Zeta', paeseId: 'it' }],
      partecipazioni: [],
    });
    expect(voceStorico(indice, incarico('a', 'z', 'allenatore'))).toMatchObject({ inDemo: false });
  });
});

describe('Profilo: Carriera da calciatore', () => {
  const indice = indiceDiProva({
    carriere: [periodo('c1', 'a', 'x', '2001-02', '2003-04'), periodo('c2', 'a', 'y', '2004-05', '2009-10')],
  });

  it('dal periodo più recente, con la sua fonte', () => {
    expect(carriera(indice, 'a').map((v) => [v.club.nome, v.rif])).toEqual([
      ['Ipsilon', { tipo: 'carriera', id: 'c2' }], ['Ics', { tipo: 'carriera', id: 'c1' }],
    ]);
  });

  it('chi non ha giocato ha una carriera vuota; chi ha solo giocato non ha incarichi', () => {
    expect(carriera(indice, 'b')).toEqual([]);
    expect(situazione(indice, 'a')).toEqual({ attuale: undefined, ultimo: undefined, storico: [] });
  });
});
