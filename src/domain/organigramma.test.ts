import { describe, expect, it } from 'vitest';
import { zonaPer, zoneDi } from './classifica';
import { etichettaCompetizione, nomeRuolo, siglaClub } from './etichette';
import { costruisciOrganigramma, ruoliPer, ultimaVerifica } from './organigramma';
import { inStagione, stagionePrecedente, stagioneValida } from './stagioni';
import type { Competizione, Incarico, Persona, Ruolo, RuoloVacante } from './types';

const ruoli: Ruolo[] = [
  { id: 'all', nome: 'Allenatore prima squadra', area: 'prima-squadra', multiplo: false, ordine: 2 },
  { id: 'pres', nome: 'Presidente / CEO', area: 'prima-squadra', multiplo: false, ordine: 1 },
  { id: 'sc', nome: 'Scouting', area: 'prima-squadra', multiplo: true, ordine: 3 },
  { id: 'gio', nome: 'Allenatore {squadraGiovanile}', area: 'settore-giovanile', multiplo: false, ordine: 1 },
  { id: 'solo-ch', nome: 'Ruolo solo svizzero', area: 'settore-giovanile', multiplo: false, ordine: 2, competizioni: ['super-league'] },
];
const competizione: Competizione = {
  id: 'serie-a', paeseId: 'it', nome: 'Serie A', livello: 1, squadraGiovanilePrincipale: 'Primavera', gironi: [], zone: [],
};
const persone: Persona[] = [
  { id: 'p1', nome: 'Anna', cognome: 'Rota' },
  { id: 'p2', nome: 'Bruno', cognome: 'Corna' },
  { id: 'p3', nome: 'Carlo', cognome: 'Bassani' },
  { id: 'p4', nome: 'Dario', cognome: 'Mapelli' },
  { id: 'p5', nome: 'Elio', cognome: 'Galbiati' },
];
const inc = (id: string, personaId: string, ruoloId: string, extra: Partial<Incarico> = {}): Incarico => ({
  id, personaId, clubId: 'c', ruoloId, dalla: '2025-26', fonteId: 'f', verificatoIl: '2026-12-01', attendibilita: 'alta', ...extra,
});

function organigramma(incarichi: Incarico[], vacanti: RuoloVacante[] = []) {
  return costruisciOrganigramma({
    ruoli, competizione, stagione: '2026-27', incarichi, vacanti,
    persona: (id) => persone.find((p) => p.id === id),
  });
}

describe('organigramma', () => {
  it('mostra sempre tutti i ruoli della competizione, in ordine, divisi per area', () => {
    const aree = organigramma([]);
    expect(aree.map((a) => a.area)).toEqual(['prima-squadra', 'settore-giovanile']);
    expect(aree[0].posti.map((p) => p.ruolo.id)).toEqual(['pres', 'all', 'sc']);
    expect(aree[1].posti.map((p) => p.ruolo.id)).toEqual(['gio']); // "solo-ch" non vale per la Serie A
    expect(aree.flatMap((a) => a.posti).every((p) => p.stato.tipo === 'non-trovato')).toBe(true);
  });

  it('usa il nome della squadra giovanile principale della competizione', () => {
    const gio = organigramma([])[1].posti[0];
    expect(gio.etichetta).toBe('Allenatore Primavera');
  });

  it('stato "nome" con l\'attendibilità; ignora gli incarichi passati', () => {
    const aree = organigramma([
      inc('i1', 'p1', 'pres', { attendibilita: 'media' }),
      inc('i0', 'p2', 'all', { dalla: '2020-21', alla: '2025-26' }), // passato
    ]);
    const [pres, all] = aree[0].posti;
    expect(pres.stato).toMatchObject({ tipo: 'nome', discordanti: false });
    if (pres.stato.tipo === 'nome') expect(pres.stato.voci[0].incarico.attendibilita).toBe('media');
    expect(all.stato.tipo).toBe('non-trovato');
  });

  it('Scouting: più persone, in ordine di cognome', () => {
    const sc = organigramma([inc('a', 'p1', 'sc'), inc('b', 'p3', 'sc'), inc('c', 'p2', 'sc')])[0].posti[2];
    expect(sc.stato.tipo).toBe('nome');
    if (sc.stato.tipo === 'nome') expect(sc.stato.voci.map((v) => v.persona.cognome)).toEqual(['Bassani', 'Corna', 'Rota']);
  });

  it('Fonti discordanti: due nomi in sospeso nello stesso ruolo', () => {
    const all = organigramma([
      inc('a', 'p4', 'all', { attendibilita: 'fonti-discordanti' }),
      inc('b', 'p5', 'all', { attendibilita: 'fonti-discordanti' }),
    ])[0].posti[1];
    expect(all.stato).toMatchObject({ tipo: 'nome', discordanti: true });
    if (all.stato.tipo === 'nome') expect(all.stato.voci).toHaveLength(2);
  });

  it('Vacante solo se c\'è il dato esplicito, e il nome vince sul vacante', () => {
    const vac: RuoloVacante = { id: 'v', clubId: 'c', ruoloId: 'all', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-05' };
    expect(organigramma([], [vac])[0].posti[1].stato).toEqual({ tipo: 'vacante', vacante: vac });
    expect(organigramma([], [{ ...vac, stagione: '2025-26' }])[0].posti[1].stato.tipo).toBe('non-trovato');
    expect(organigramma([inc('a', 'p1', 'all')], [vac])[0].posti[1].stato.tipo).toBe('nome');
  });

  it('ultima verifica: la data più recente tra nomi e vacanti', () => {
    const vac: RuoloVacante = { id: 'v', clubId: 'c', ruoloId: 'gio', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-06' };
    expect(ultimaVerifica(organigramma([inc('a', 'p1', 'pres', { verificatoIl: '2026-12-02' })], [vac]))).toBe('2026-12-06');
    expect(ultimaVerifica(organigramma([]))).toBeUndefined();
  });

  it('ruoliPer filtra per competizione', () => {
    expect(ruoliPer(ruoli, 'super-league').map((r) => r.id)).toContain('solo-ch');
  });
});

describe('stagioni', () => {
  it('formato e confronti', () => {
    expect(stagioneValida('2026-27')).toBe(true);
    expect(stagioneValida('2099-00')).toBe(true);
    expect(stagioneValida('2026-28')).toBe(false);
    expect(stagioneValida('2026/27')).toBe(false);
    expect(inStagione('2026-27', '2024-25')).toBe(true);
    expect(inStagione('2026-27', '2024-25', '2025-26')).toBe(false);
    expect(stagionePrecedente('2026-27')).toBe('2025-26');
    expect(stagionePrecedente('2000-01')).toBe('1999-00');
  });
});

describe('classifica e etichette', () => {
  const zone = [
    { tipo: 'promozione' as const, da: 1, a: 1 },
    { tipo: 'salvezza' as const, da: 13, a: 16, etichetta: 'Playout' },
  ];
  it('zona di una posizione', () => {
    expect(zonaPer(1, zone)?.tipo).toBe('promozione');
    expect(zonaPer(14, zone)?.etichetta).toBe('Playout');
    expect(zonaPer(7, zone)).toBeUndefined();
  });
  it('le zone del girone prevalgono su quelle della competizione', () => {
    expect(zoneDi({ zone }, { zone: [] })).toEqual([]);
    expect(zoneDi({ zone }, {})).toBe(zone);
  });
  it('etichette', () => {
    expect(etichettaCompetizione({ nome: 'Serie D' }, { nome: 'Girone A' })).toBe('Serie D Girone A');
    expect(nomeRuolo({ nome: 'Allenatore {squadraGiovanile}' }, { squadraGiovanilePrincipale: 'U21' })).toBe('Allenatore U21');
    expect(siglaClub({ nome: 'Grasshopper Club Zürich' })).toBe('GC');
    expect(siglaClub({ nome: 'Basilea' })).toBe('BA');
    expect(siglaClub({ nome: 'Basilea', sigla: 'FCB' })).toBe('FCB');
  });
});
