import { describe, expect, it } from 'vitest';
import type { VoceStorico } from '../../domain/profilo';
import type { ClubInComune, ComuneRete } from '../../domain/rete';
import { nomiDelConfronto, raggruppaClubInComune, raggruppaComune, testoIncaricoRete, testoStagioni } from './testi';

const ics = { id: 'x', nome: 'Ics', citta: 'Ics', paeseId: 'it' };

describe('come si scrivono Rete e Confronto', () => {
  it('le stagioni di fila diventano un intervallo', () => {
    expect(testoStagioni(['2021-22', '2019-20', '2020-21', '2024-25', '2024-25'])).toBe('2019-20 – 2021-22, 2024-25');
  });

  it('stesso club e stesso "come" in più stagioni: una riga sola, nell’ordine di arrivo', () => {
    const voce = (stagione: string, come: string) => ({ club: ics, stagione, come, mio: [], suo: [] }) as ComuneRete;
    expect(raggruppaComune([voce('2021-22', 'compagni di squadra'), voce('2020-21', 'DS e allenatore'), voce('2019-20', 'compagni di squadra')]))
      .toMatchObject([
        { come: 'compagni di squadra', stagioni: '2019-20, 2021-22' },
        { come: 'DS e allenatore', stagioni: '2020-21' },
      ]);
  });

  it('club in comune: si vedono i ruoli di ciascuna, anche da calciatore', () => {
    const voce = (stagione: string): ClubInComune => ({
      club: ics, stagione,
      a: [{ tipo: 'incarico', ruoloId: 'patron', ruolo: 'Patron' }],
      b: [{ tipo: 'calciatore' }],
    });
    expect(raggruppaClubInComune([voce('2020-21'), voce('2019-20')]))
      .toMatchObject([{ stagioni: '2019-20 – 2020-21', a: 'Patron', b: 'Calciatore' }]);
  });

  it('incarico di oggi, ultimo incarico e nessun incarico', () => {
    const voce = { ruolo: 'Allenatore', club: ics, dalla: '2022-23', alla: '2024-25' } as VoceStorico;
    expect(testoIncaricoRete(voce, true)).toBe('Oggi: Allenatore · Ics');
    expect(testoIncaricoRete(voce, false)).toBe('Ultimo incarico: Allenatore · Ics (2024-25)');
    expect(testoIncaricoRete(undefined, false)).toBe('Nessun incarico da dirigente o allenatore');
  });

  it('due omonimi a confronto hanno un numero', () => {
    const p = (id: string) => ({ id, nome: 'Marco', cognome: 'Prova' });
    expect(nomiDelConfronto(p('1'), p('2'))).toEqual(['Marco Prova (1)', 'Marco Prova (2)']);
  });
});
