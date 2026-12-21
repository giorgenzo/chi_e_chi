import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from '../caricaDemo';
import type { DatiDemo } from '../formatoFile';
import { componiDaRighe, stagioneCorrente } from './mappe';
import { righeDaiJson } from './righeDiProva';

/**
 * Il database non garantisce l'ordine delle righe e tiene le date di verifica senza ora:
 * si confronta quello che c'è, non com'è disposto.
 */
function confrontabile(d: DatiDemo) {
  const ordinati = <T>(v: T[], chiave: (x: T) => string) => [...v].sort((a, b) => chiave(a).localeCompare(chiave(b)));
  const perId = <T extends { id: string }>(v: T[]) => ordinati(v, (x) => x.id);
  const soloData = <T extends { id: string; verificatoIl: string }>(v: T[]) =>
    perId(v.map((x) => ({ ...x, verificatoIl: x.verificatoIl.slice(0, 10) })));
  return {
    stagione: d.stagione,
    paesi: perId(d.paesi),
    competizioni: perId(d.competizioni.map((c) => ({ ...c, gironi: perId(c.gironi) }))),
    ruoli: perId(d.ruoli),
    club: perId(d.club),
    partecipazioni: ordinati(d.partecipazioni, (p) => p.clubId + p.stagione),
    classifiche: ordinati(d.classifiche, (c) => c.competizioneId + (c.gironeId ?? '')),
    persone: perId(d.persone),
    fonti: perId(d.fonti),
    incarichi: soloData(d.incarichi),
    vacanti: soloData(d.vacanti),
    carriere: soloData(d.carriere),
  };
}

describe('dalle righe ai dati', () => {
  it('ricompone gli stessi dati della demo alla data di riferimento', () => {
    const righe = righeDaiJson();
    const ora = new Date(`${righe.organizzazioni[0].data_riferimento}T12:00:00Z`);
    expect(confrontabile(componiDaRighe(righe))).toEqual(confrontabile(caricaDatiDemo(ora)));
  });

  it('la stagione corrente è la più recente tra le partecipazioni', () => {
    const p = { club_id: 'x', competizione_id: 'serie-a', girone_id: null };
    expect(stagioneCorrente([{ ...p, stagione: '2026-27' }, { ...p, stagione: '2027-28' }, { ...p, stagione: '2025-26' }]))
      .toBe('2027-28');
    expect(() => stagioneCorrente([])).toThrow(/stagione corrente/);
  });

  it('ignora la nazionalità e tiene la «Conferma interna» senza indirizzo', () => {
    const righe = righeDaiJson();
    righe.persone[0].nazionalita = 'Italia';
    righe.fonti[0] = { id: righe.fonti[0].id, nome: 'Conferma interna', tipo: 'conferma-interna', indirizzo: null };
    const d = componiDaRighe(righe);
    expect(d.persone[0]).not.toHaveProperty('nazionalita');
    expect(d.fonti[0]).toEqual({ id: righe.fonti[0].id, nome: 'Conferma interna', tipo: 'conferma-interna', indirizzo: '' });
  });
});
