import { describe, expect, it } from 'vitest';
import type { ClassificaGirone } from '../data/DataService';
import type { PostoOrganigramma, VoceIncarico } from '../domain/organigramma';
import { chiaveListaDi, posizioneIn, prendiClubSfogliato, provenienzaDaClassifica, ricordaClubSfogliato } from './listaScheda';
import { fontiDellaRiga, righeDelPosto } from './righeOrganigramma';

describe('passaggio lista → scheda', () => {
  it('la provenienza segue l\'ordine di classifica', () => {
    const k = {
      competizione: { id: 'serie-d' }, girone: { id: 'A' }, etichetta: 'Serie D Girone A',
      righe: [{ club: { id: 'x' } }, { club: { id: 'y' } }, { club: { id: 'z' } }],
    } as unknown as ClassificaGirone;
    expect(provenienzaDaClassifica(k)).toEqual({ sequenza: ['x', 'y', 'z'], etichetta: 'Serie D Girone A', chiaveLista: 'serie-d|A' });
    expect(chiaveListaDi('serie-a')).toBe('serie-a|');
  });

  it('posizione, precedente e successivo (nessun giro)', () => {
    expect(posizioneIn(['x', 'y', 'z'], 'y')).toEqual({ indice: 1, totale: 3, precedente: 'x', successivo: 'z' });
    expect(posizioneIn(['x', 'y', 'z'], 'x')).toMatchObject({ precedente: undefined, successivo: 'y' });
    expect(posizioneIn(['x', 'y', 'z'], 'z')).toMatchObject({ precedente: 'y', successivo: undefined });
    expect(posizioneIn(['x'], 'q')).toMatchObject({ indice: -1, precedente: undefined, successivo: undefined });
  });

  it('il club sfogliato si evidenzia una volta sola, e solo nella sua lista', () => {
    ricordaClubSfogliato('serie-a|', 'atalanta');
    expect(prendiClubSfogliato('serie-d|A')).toBeUndefined();
    ricordaClubSfogliato('serie-a|', 'atalanta');
    expect(prendiClubSfogliato('serie-a|')).toBe('atalanta');
    expect(prendiClubSfogliato('serie-a|')).toBeUndefined();
  });
});

describe('righe dell\'organigramma', () => {
  const voce = (id: string, discorde = false) => ({
    incarico: { id, attendibilita: discorde ? 'fonti-discordanti' : 'alta' },
    persona: { id: `p-${id}`, nome: 'N', cognome: id },
  }) as unknown as VoceIncarico;
  const posto = (stato: PostoOrganigramma['stato']) => ({ ruolo: {}, etichetta: 'Ruolo', stato }) as PostoOrganigramma;

  it('una riga per persona (Scouting), con la sua fonte', () => {
    const righe = righeDelPosto(posto({ tipo: 'nome', voci: [voce('a'), voce('b'), voce('c')], discordanti: false }));
    expect(righe.map((r) => r.tipo)).toEqual(['nome', 'nome', 'nome']);
    expect(fontiDellaRiga(righe[1])).toEqual([{ tipo: 'incarico', id: 'b' }]);
  });

  it('Fonti discordanti: una riga sola con le due fonti', () => {
    const righe = righeDelPosto(posto({ tipo: 'nome', voci: [voce('a', true), voce('b', true)], discordanti: true }));
    expect(righe).toHaveLength(1);
    expect(righe[0].tipo).toBe('discordanti');
    expect(fontiDellaRiga(righe[0])).toHaveLength(2);
  });

  it('Non trovato senza fonte, Vacante con la sua fonte', () => {
    expect(fontiDellaRiga(righeDelPosto(posto({ tipo: 'non-trovato' }))[0])).toEqual([]);
    const vacante = { id: 'v1', clubId: 'c', ruoloId: 'r', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-01' };
    expect(fontiDellaRiga(righeDelPosto(posto({ tipo: 'vacante', vacante }))[0])).toEqual([{ tipo: 'vacante', id: 'v1' }]);
  });
});
