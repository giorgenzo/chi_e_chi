import { describe, expect, it } from 'vitest';
import type { VoceStorico } from '../../domain/profilo';
import type { ClubInComune, ComuneRete, Come } from '../../domain/rete';
import { fraseCome, nomiBrevi, nomiDelConfronto, raggruppaClubInComune, raggruppaComune, testoIncaricoRete, testoStagioni } from './testi';

const ics = { id: 'x', nome: 'Ics', citta: 'Ics', paeseId: 'it' };

describe('come si scrivono Rete e Confronto', () => {
  it('le stagioni di fila diventano un intervallo', () => {
    expect(testoStagioni(['2021-22', '2019-20', '2020-21', '2024-25', '2024-25'])).toBe('2019-20 – 2021-22, 2024-25');
  });

  it('stesso club e stessi ruoli in più stagioni: una riga sola, nell’ordine di arrivo', () => {
    const calc: Come = { tipo: 'calciatore' };
    const ds: Come = { tipo: 'incarico', ruoloId: 'direttore-sportivo', ruolo: 'Direttore sportivo' };
    const voce = (stagione: string, mio: Come[], suo: Come[]) => ({ club: ics, stagione, come: '', mio, suo }) as ComuneRete;
    expect(raggruppaComune([voce('2021-22', [calc], [calc]), voce('2020-21', [ds], [calc]), voce('2019-20', [calc], [calc])]))
      .toMatchObject([
        { mio: 'Calciatore', suo: 'Calciatore', stagioni: '2019-20, 2021-22' },
        { mio: 'Direttore sportivo', suo: 'Calciatore', stagioni: '2020-21' },
      ]);
  });

  it('la frase del «come»: compagni, stesso ruolo, oppure ogni ruolo col suo nome', () => {
    expect(fraseCome({ mio: 'Calciatore', suo: 'Calciatore' }, 'Alfa', 'Beta')).toEqual({ tipo: 'insieme', testo: 'Compagni di squadra' });
    expect(fraseCome({ mio: 'Scouting', suo: 'Scouting' }, 'Alfa', 'Beta')).toEqual({ tipo: 'insieme', testo: 'Entrambi: Scouting' });
    expect(fraseCome({ mio: 'Direttore sportivo', suo: 'Calciatore' }, 'Alfa', 'Beta')).toEqual({
      tipo: 'distinti', mio: { nome: 'Alfa', ruoli: 'Direttore sportivo' }, suo: { nome: 'Beta', ruoli: 'Calciatore' },
    });
  });

  it('nomi nelle frasi: il cognome, o il nome intero se i cognomi sono uguali (anche con nomi lunghi)', () => {
    expect(nomiBrevi({ nome: 'Aldo', cognome: 'Alfa' }, { nome: 'Bruno', cognome: 'Beta' })).toEqual(['Alfa', 'Beta']);
    expect(nomiBrevi({ nome: 'Marco', cognome: 'Prova' }, { nome: 'Luca', cognome: 'prova' })).toEqual(['Marco Prova', 'Luca prova']);
    expect(nomiBrevi({ nome: 'Marco', cognome: 'Prova' }, { nome: 'Marco', cognome: 'Prova' }, ['Marco Prova (1)', 'Marco Prova (2)']))
      .toEqual(['Marco Prova (1)', 'Marco Prova (2)']);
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
