import { describe, expect, it } from 'vitest';
import { incarico, indiceDiProva } from './baseDiProva';
import { dataRiferimento, filtraCambi, opzioniFiltri, ricavaCambi, riepiloga, type Cambio } from './novita';
import type { RuoloVacante } from './types';

const OGGI = '2026-12-08';
const breve = (c: Cambio) => [c.tipo, c.data, c.club.id, c.ruoloId, c.persona?.id ?? '-'];
const vacante = (altro: Partial<RuoloVacante> = {}): RuoloVacante => ({
  id: 'v', clubId: 'x', ruoloId: 'direttore-sportivo', stagione: '2026-27', fonteId: 'f',
  verificatoIl: '2026-12-05T10:30:00.000Z', ...altro,
});

describe('Novità', () => {
  it('la data di riferimento è l\'istantanea più recente', () => {
    const k = (dataVersione: string) => ({ attribuzione: { fonte: '', titolo: '', url: '', licenza: '', licenzaUrl: '', dataVersione } });
    expect(dataRiferimento([k('2026-12-06'), k('2026-12-08T09:00:00Z'), k('2026-12-07')])).toBe('2026-12-08');
    expect(() => dataRiferimento([])).toThrow();
  });

  it('fine di un ruolo e inizio di un altro nello stesso club = un solo cambio di ruolo', () => {
    const indice = indiceDiProva({ incarichi: [
      incarico('a', 'x', 'direttore-sportivo', { dalla: '2024-25', alla: '2026-27', fine: '2026-10-01' }),
      incarico('a', 'x', 'direttore-generale', { inizio: '2026-10-10' }),
    ] });
    const cambi = ricavaCambi(indice, OGGI);
    expect(cambi.map(breve)).toEqual([['cambio-ruolo', '2026-10-10', 'x', 'direttore-generale', 'a']]);
    expect(cambi[0]).toMatchObject({ ruolo: 'Direttore generale', ruoloPrecedente: 'Direttore sportivo' });
    // Il filtro Ruolo lo trova con il ruolo lasciato e con quello nuovo.
    expect(filtraCambi(cambi, { ruoloId: 'direttore-sportivo' })).toHaveLength(1);
    expect(filtraCambi(cambi, { ruoloId: 'direttore-generale' })).toHaveLength(1);
    expect(filtraCambi(cambi, { ruoloId: 'allenatore' })).toEqual([]);
  });

  it('non è un cambio di ruolo: stesso ruolo, altro club o troppo tempo in mezzo', () => {
    const tipi = (ruolo: string, clubId: string, inizio: string) => ricavaCambi(indiceDiProva({ incarichi: [
      incarico('a', 'x', 'direttore-sportivo', { fine: '2026-09-01' }),
      incarico('a', clubId, ruolo, { inizio }),
    ] }), OGGI).map((c) => c.tipo);
    expect(tipi('direttore-sportivo', 'x', '2026-09-05')).toEqual(['nuovo-incarico', 'uscita']);
    expect(tipi('direttore-generale', 'y', '2026-09-05')).toEqual(['nuovo-incarico', 'uscita']);
    expect(tipi('direttore-generale', 'x', '2026-10-15')).toEqual(['nuovo-incarico', 'uscita']);
  });

  it('nessun cambio con data futura, e l\'uscita resta se il nuovo ruolo è futuro', () => {
    const indice = indiceDiProva({ incarichi: [
      incarico('a', 'x', 'direttore-sportivo', { fine: '2026-12-01' }),
      incarico('a', 'x', 'direttore-generale', { inizio: '2026-12-20' }),
      incarico('b', 'y', 'allenatore', { fine: '2026-12-09' }),
    ], vacanti: [vacante({ dal: '2026-12-10', clubId: 'y' })] });
    expect(ricavaCambi(indice, OGGI).map(breve)).toEqual([['uscita', '2026-12-01', 'x', 'direttore-sportivo', 'a']]);
  });

  it('se l\'uscita è futura, anche il vacante che ne segue lo è', () => {
    const indice = indiceDiProva({
      incarichi: [incarico('a', 'x', 'direttore-sportivo', { fine: '2026-12-09' })], vacanti: [vacante()],
    });
    expect(ricavaCambi(indice, OGGI)).toEqual([]);
  });

  it('solo la stagione corrente: lo Storico non finisce nelle Novità', () => {
    const indice = indiceDiProva({ incarichi: [
      incarico('a', 'x', 'allenatore', { dalla: '2018-19', alla: '2019-20', inizio: '2018-07-01', fine: '2019-12-01' }),
    ] });
    expect(ricavaCambi(indice, OGGI)).toEqual([]);
  });

  it('data di un ruolo vacante: la sua, poi l\'ultima uscita, poi la verifica (mai oltre oggi)', () => {
    const uscita = incarico('a', 'x', 'direttore-sportivo', { fine: '2026-11-04' });
    const data = (v: RuoloVacante, incarichi = [uscita]) =>
      ricavaCambi(indiceDiProva({ incarichi, vacanti: [v] }), OGGI).find((c) => c.tipo === 'ruolo-vacante')?.data;
    expect(data(vacante({ dal: '2026-11-20' }))).toBe('2026-11-20');
    expect(data(vacante())).toBe('2026-11-04');
    expect(data(vacante(), [])).toBe('2026-12-05');
    expect(data(vacante({ verificatoIl: '2026-12-11T10:30:00.000Z' }), [])).toBe(OGGI);
  });

  it('uscita e vacante sono due cambi; con un titolare il vacante non c\'è', () => {
    const uscita = incarico('a', 'x', 'direttore-sportivo', { fine: '2026-11-04' });
    const cambi = ricavaCambi(indiceDiProva({ incarichi: [uscita], vacanti: [vacante()] }), OGGI);
    expect(cambi.map((c) => c.tipo)).toEqual(['ruolo-vacante', 'uscita']);
    expect(cambi[0].persona).toBeUndefined();
    expect(cambi[0].attendibilita).toBeUndefined();
    const coperto = indiceDiProva({ incarichi: [uscita, incarico('b', 'x', 'direttore-sportivo')], vacanti: [vacante()] });
    expect(ricavaCambi(coperto, OGGI).map((c) => c.tipo)).toEqual(['uscita']);
  });

  it('riepilogo degli ultimi 7 giorni, compresi il primo e l\'ultimo', () => {
    const indice = indiceDiProva({ incarichi: [
      incarico('a', 'x', 'allenatore', { inizio: '2026-12-08' }),
      incarico('b', 'y', 'allenatore', { inizio: '2026-12-02' }),
      incarico('c', 'y', 'direttore-sportivo', { fine: '2026-12-01' }),
    ] });
    const r = riepiloga(ricavaCambi(indice, OGGI), OGGI);
    expect(r).toMatchObject({ dal: '2026-12-02', al: OGGI, totale: 2 });
    expect(r.perTipo).toEqual({ 'nuovo-incarico': 2, uscita: 0, 'ruolo-vacante': 0, 'cambio-ruolo': 0 });
  });

  it('opzioni dei filtri: gironi della demo e nomi di ruolo senza doppioni', () => {
    const indice = indiceDiProva();
    expect(opzioniFiltri(indice).gironi).toEqual([]);
    const o = opzioniFiltri(indice, { paeseId: 'it', competizioneId: 'prova' });
    expect(o.gironi.map((g) => g.id)).toEqual(['A']);
    expect(o.ruoli.map((r) => r.nome)).toEqual([
      'Direttore generale', 'Direttore sportivo', 'Scouting (prima squadra)', 'Allenatore prima squadra',
      'Scouting (settore giovanile)',
    ]);
    expect(opzioniFiltri(indice, { paeseId: 'ch' }).competizioni).toEqual([]);
  });

  it('nel filtro le altre squadre giovanili hanno un nome che non si confonde con la principale', () => {
    const indice = indiceDiProva();
    indice.ruoli = [...indice.ruoli, {
      id: 'allenatore-altra-squadra-giovanile', nome: 'Allenatore squadra giovanile',
      area: 'settore-giovanile', multiplo: true, ordine: 9,
    }];
    expect(opzioniFiltri(indice).ruoli.at(-1)!.nome).toBe('Allenatore altre squadre giovanili');
  });

  it('filtri paese, competizione e girone, anche insieme', () => {
    const cambi = ricavaCambi(indiceDiProva({ incarichi: [incarico('a', 'x', 'allenatore', { inizio: '2026-12-01' })] }), OGGI);
    expect(filtraCambi(cambi, { paeseId: 'it', competizioneId: 'prova', gironeId: 'A' })).toHaveLength(1);
    for (const f of [{ paeseId: 'ch' }, { competizioneId: 'altra' }, { gironeId: 'B' }, { paeseId: 'it', gironeId: 'B' }]) {
      expect(filtraCambi(cambi, f)).toEqual([]);
    }
  });
});
