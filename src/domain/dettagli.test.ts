// Qualifica ufficiale, area e responsabile come li mostra l'app.
import { describe, expect, it } from 'vitest';
import { dettagliIncarico } from './dettagli';
import type { Incarico, Persona, Ruolo } from './types';

const ruolo = (id: string, nome: string, altro: Partial<Ruolo> = {}): Ruolo =>
  ({ id, nome, area: 'prima-squadra', multiplo: true, ordine: 1, ...altro });
const incarico = (id: string, personaId: string, altro: Partial<Incarico> = {}): Incarico => ({
  id, personaId, clubId: 'x', ruoloId: 'r', dalla: '2026-27', fonteId: 'f', verificatoIl: '2026-12-20', attendibilita: 'alta',
  ...altro,
});
const persone: Persona[] = [
  { id: 'a', nome: 'Aldo', cognome: 'Alfa' }, { id: 'b', nome: 'Bruno', cognome: 'Beta' }, { id: 'b2', nome: 'Bruno', cognome: 'Beta' },
];
const SCOUT = ruolo('scout-area-italia', 'Scout area Italia', { areaPredefinita: 'Italia' });

const dettagli = (i: Partial<Incarico>, altri: Incarico[] = [], r = SCOUT, etichetta = r.nome) => dettagliIncarico({
  incarico: incarico('i', 'a', i), ruolo: r, etichetta, stagione: '2026-27', incarichi: altri,
  persona: (id) => persone.find((p) => p.id === id),
});

describe('qualifica ufficiale', () => {
  it('si mostra solo se non ripete il ruolo o una sua etichetta', () => {
    const rsg = ruolo('responsabile-settore-giovanile', 'Responsabile settore giovanile');
    const allenatore = ruolo('allenatore', 'Allenatore prima squadra');
    const giovanile = ruolo('allenatore-giovanile', 'Allenatore {squadraGiovanile}');
    expect(dettagli({ dicitura: 'Responsabile SG' }, [], rsg)).toBeUndefined();
    expect(dettagli({ dicitura: 'allenatore 1ª squadra' }, [], allenatore)).toBeUndefined();
    expect(dettagli({ dicitura: 'Allenatore U19' }, [], giovanile, 'Allenatore U19')).toBeUndefined();
    expect(dettagli({ dicitura: 'Head of Academy' }, [], rsg)).toEqual({ dicitura: 'Head of Academy' });
  });
});

describe('area', () => {
  it('quella dell’incarico, altrimenti quella predefinita del ruolo', () => {
    expect(dettagli({ area: ['Spagna'] })).toEqual({ area: ['Spagna'] });
    expect(dettagli({})).toEqual({ area: ['Italia'] });
    expect(dettagli({}, [], ruolo('direttore-sportivo', 'Direttore sportivo'))).toBeUndefined();
  });
});

describe('responsabile', () => {
  const capo = (altri: Incarico[]) => dettagli({ responsabile: 'bruno beta' }, altri)?.responsabile;

  it('collegato solo se nel club è in carica una sola persona con quel nome', () => {
    expect(capo([incarico('j', 'b')])).toEqual({ nome: 'bruno beta', personaId: 'b' });
    // Due incarichi della stessa persona contano una volta.
    expect(capo([incarico('j', 'b'), incarico('k', 'b')])).toEqual({ nome: 'bruno beta', personaId: 'b' });
  });

  it('altrimenti resta testo: nessuno, due omonimi, altro club o incarico concluso', () => {
    for (const altri of [
      [], [incarico('j', 'b'), incarico('k', 'b2')], [incarico('j', 'b', { clubId: 'y' })],
      [incarico('j', 'b', { fine: '2026-10-01' })],
    ]) expect(capo(altri)).toEqual({ nome: 'bruno beta' });
  });
});
