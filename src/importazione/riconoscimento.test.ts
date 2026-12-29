// Etichette dei ruoli, squadre seguite e aree geografiche.
import { describe, expect, it } from 'vitest';
import { ETICHETTE_RUOLO } from '../domain/etichetteRuolo';
import { leggiArea, leggiQualifica, riconosciRuolo } from './riconoscimento';
import { chiave } from './testo';

const ruolo = (testo: string) => riconosciRuolo(testo)?.ruoloId;

describe('ruoli', () => {
  it('ogni etichetta porta a un ruolo solo', () => {
    const viste = new Map<string, string>();
    for (const [id, etichette] of Object.entries(ETICHETTE_RUOLO)) {
      for (const e of etichette) {
        expect(viste.get(chiave(e)) ?? id, e).toBe(id);
        expect(ruolo(e), e).toBe(id);
        viste.set(chiave(e), id);
      }
    }
  });

  it('i responsabili scouting hanno il loro ruolo; «Scouting» resta Scouting', () => {
    for (const e of ['Responsabile scouting', 'Capo scouting prima squadra', 'Responsabile scouting prima squadra']) {
      expect(ruolo(e)).toBe('responsabile-scouting-prima-squadra');
    }
    for (const e of ['Scouting', 'Scouting prima squadra']) expect(ruolo(e)).toBe('scouting-prima-squadra');
    expect(ruolo('Capo scouting giovanile')).toBe('capo-scouting');
    expect(ruolo('Scout settore giovanile')).toBe('scouting-settore-giovanile');
  });
});

describe('squadre seguite e aree', () => {
  it('U23, U21 e U20 stanno tra Primavera e U19', () => {
    expect(leggiQualifica('U19/U23')).toBe('U23');
    expect(leggiQualifica('U20/Primavera')).toBe('Primavera');
    expect(riconosciRuolo('Allenatore U21')).toEqual({ ruoloId: 'allenatore-altra-squadra-giovanile', qualifica: 'U21' });
  });

  it('aree separate da , ; o /, senza doppioni, con l’Italia scritta in un modo solo', () => {
    expect(leggiArea('Italia, Spagna;Portogallo / italy , IT')).toEqual(['Italia', 'Spagna', 'Portogallo']);
    expect(leggiArea(' ; , / ')).toEqual([]);
  });
});
