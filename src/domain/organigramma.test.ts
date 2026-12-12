import { describe, expect, it } from 'vitest';
import { zonaPer, zoneDi } from './classifica';
import { etichettaCompetizione, nomeRuolo, siglaClub } from './etichette';
import { costruisciOrganigramma, ruoliPer, ultimaVerifica } from './organigramma';
import { inStagione, stagioneDellaData, stagionePrecedente, stagioneValida } from './stagioni';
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

  describe('ruoli "solo se presente" e qualifica (F3c)', () => {
    const ruoliPiu: Ruolo[] = [
      { id: 'pres', nome: 'Presidente', area: 'prima-squadra', multiplo: false, ordine: 1, conQualifica: true },
      { id: 'dg', nome: 'Direttore generale', area: 'prima-squadra', multiplo: false, ordine: 2, soloSePresente: true },
      { id: 'ds', nome: 'Direttore sportivo', area: 'prima-squadra', multiplo: false, ordine: 3 },
      { id: 'sc-gio', nome: 'Scouting', area: 'settore-giovanile', multiplo: true, ordine: 1, conQualifica: true },
    ];
    const piu = (incarichi: Incarico[], vacanti: RuoloVacante[] = []) => costruisciOrganigramma({
      ruoli: ruoliPiu, competizione, stagione: '2026-27', incarichi, vacanti,
      persona: (id) => persone.find((p) => p.id === id),
    });
    const ids = (a: ReturnType<typeof piu>) => a[0].posti.map((p) => p.ruolo.id);

    it('senza dati il ruolo non compare: nessuna riga, e mai Non trovato', () => {
      const aree = piu([]);
      expect(ids(aree)).toEqual(['pres', 'ds']);
      expect(aree.flatMap((a) => a.posti).every((p) => p.stato.tipo === 'non-trovato')).toBe(true);
    });

    it('con un incarico il ruolo compare, nella sua posizione, con il nome', () => {
      const aree = piu([inc('a', 'p1', 'dg')]);
      expect(ids(aree)).toEqual(['pres', 'dg', 'ds']);
      expect(aree[0].posti[1].stato).toMatchObject({ tipo: 'nome', discordanti: false });
    });

    it('con un Vacante esplicito compare come Vacante; con un incarico passato o concluso senza titolare no', () => {
      const vac: RuoloVacante = { id: 'v', clubId: 'c', ruoloId: 'dg', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-05' };
      expect(piu([], [vac])[0].posti[1].stato.tipo).toBe('vacante');
      expect(ids(piu([inc('a', 'p1', 'dg', { dalla: '2020-21', alla: '2025-26' })]))).toEqual(['pres', 'ds']);
      expect(ids(piu([inc('a', 'p1', 'dg', { alla: '2026-27', fine: '2026-09-10' })]))).toEqual(['pres', 'ds']);
    });

    it('può avere "Prima: …" come gli altri ruoli, se c\'è anche il titolare', () => {
      const p = piu([
        inc('ex', 'p2', 'dg', { dalla: '2023-24', alla: '2026-27', fine: '2026-09-10' }),
        inc('nuovo', 'p1', 'dg', { inizio: '2026-09-20', dalla: '2026-27' }),
      ])[0].posti[1];
      expect(p.stato.tipo).toBe('nome');
      expect(p.precedente?.persona.id).toBe('p2');
    });

    it('Presidente con patron e co-presidente: il titolare per primo, poi chi ha la qualifica', () => {
      const p = piu([
        inc('a', 'p1', 'pres', { qualifica: 'Patron' }), // cognome "Rota": dopo "Bassani" ma comunque dopo il titolare
        inc('b', 'p3', 'pres', { qualifica: 'Co-presidente' }),
        inc('c', 'p2', 'pres'),
      ])[0].posti[0];
      expect(p.stato.tipo).toBe('nome');
      if (p.stato.tipo !== 'nome') return;
      expect(p.stato.voci.map((v) => [v.persona.cognome, v.incarico.qualifica])).toEqual([
        ['Corna', undefined], ['Bassani', 'Co-presidente'], ['Rota', 'Patron'],
      ]);
      expect(p.stato.discordanti).toBe(false);
    });

    it('Fonti discordanti: contano solo i titolari, non chi ha una qualifica', () => {
      const discorde = (id: string, p: string, extra: Partial<Incarico> = {}) =>
        inc(id, p, 'pres', { attendibilita: 'fonti-discordanti', ...extra });
      const solo = piu([discorde('a', 'p1', { qualifica: 'Patron' }), inc('b', 'p2', 'pres')])[0].posti[0];
      expect(solo.stato).toMatchObject({ tipo: 'nome', discordanti: false });
      const due = piu([discorde('a', 'p1'), discorde('b', 'p2'), inc('c', 'p3', 'pres', { qualifica: 'Patron' })])[0].posti[0];
      expect(due.stato).toMatchObject({ tipo: 'nome', discordanti: true });
    });

    it('le squadre giovanili seguono l\'ordine della Competizione, dopo chi non ha qualifica', () => {
      const conSquadre = costruisciOrganigramma({
        ruoli: ruoliPiu, competizione: { ...competizione, squadreGiovanili: ['Primavera', 'U18', 'U17', 'U16'] },
        stagione: '2026-27', vacanti: [], persona: (id) => persone.find((p) => p.id === id),
        incarichi: [
          inc('a', 'p1', 'sc-gio', { qualifica: 'U16' }), inc('b', 'p2', 'sc-gio', { qualifica: 'U18' }),
          inc('c', 'p3', 'sc-gio', { qualifica: 'U17' }), inc('d', 'p4', 'sc-gio'),
        ],
      })[1].posti[0];
      if (conSquadre.stato.tipo !== 'nome') throw new Error('atteso un nome');
      expect(conSquadre.stato.voci.map((v) => v.incarico.qualifica)).toEqual([undefined, 'U18', 'U17', 'U16']);
    });

    it('Scouting: la squadra seguita è la qualifica di ciascuna persona', () => {
      const p = piu([inc('a', 'p1', 'sc-gio', { qualifica: 'U17' }), inc('b', 'p2', 'sc-gio')])[1].posti[0];
      if (p.stato.tipo !== 'nome') throw new Error('atteso un nome');
      expect(p.stato.voci.map((v) => v.incarico.qualifica)).toEqual([undefined, 'U17']);
    });
  });

  describe('incarichi conclusi nella stagione (F3b)', () => {
    const ex = inc('ex', 'p2', 'all', { dalla: '2023-24', alla: '2026-27', fine: '2026-09-10' });
    const nuovo = inc('nuovo', 'p1', 'all', { dalla: '2026-27', inizio: '2026-09-20' });
    const posto = (i: Incarico[], v: RuoloVacante[] = []) => organigramma(i, v)[0].posti[1]; // Allenatore prima squadra

    it('ex con sostituto: il titolare è chi è subentrato, "In carica dal…", e l\'ex è il precedente', () => {
      const p = posto([ex, nuovo]);
      expect(p.stato.tipo).toBe('nome');
      if (p.stato.tipo !== 'nome') return;
      expect(p.stato.voci).toHaveLength(1);
      expect(p.stato.voci[0].persona.id).toBe('p1');
      expect(p.stato.voci[0].inCaricoDal).toBe('2026-09-20');
      expect(p.stato.discordanti).toBe(false);
      expect(p.precedente?.persona.id).toBe('p2');
      expect(p.precedente?.incarico.fine).toBe('2026-09-10');
    });

    it('ex senza sostituto: il ruolo è Vacante (con la sua fonte) e l\'ex è il precedente', () => {
      const vac: RuoloVacante = { id: 'v', clubId: 'c', ruoloId: 'all', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-05' };
      const p = posto([ex], [vac]);
      expect(p.stato).toEqual({ tipo: 'vacante', vacante: vac });
      expect(p.precedente?.persona.id).toBe('p2');
    });

    it('ex senza altro dato: Non trovato, con il precedente', () => {
      const p = posto([ex]);
      expect(p.stato.tipo).toBe('non-trovato');
      expect(p.precedente?.incarico.id).toBe('ex');
    });

    it('nessun ex: nessun precedente e nessuna data "In carica dal"', () => {
      const senzaEx = organigramma([inc('a', 'p1', 'all', { dalla: '2024-25' }), inc('b', 'p3', 'pres')]);
      for (const { stato, precedente } of senzaEx.flatMap((a) => a.posti)) {
        expect(precedente).toBeUndefined();
        if (stato.tipo === 'nome') for (const v of stato.voci) expect(v.inCaricoDal).toBeUndefined();
      }
    });

    it('"In carica dal…" solo se l\'inizio cade nella stagione corrente', () => {
      const vecchio = posto([inc('a', 'p1', 'all', { dalla: '2024-25', inizio: '2024-09-01' })]);
      if (vecchio.stato.tipo === 'nome') expect(vecchio.stato.voci[0].inCaricoDal).toBeUndefined();
      expect(vecchio.stato.tipo).toBe('nome');
    });

    it('un ex di una stagione passata non è il precedente; il più recente tra più ex sì', () => {
      const passato = inc('vecchio', 'p3', 'all', { dalla: '2019-20', alla: '2025-26', fine: '2026-05-30' });
      expect(posto([passato]).precedente).toBeUndefined();
      const altroEx = inc('ex2', 'p4', 'all', { dalla: '2026-27', alla: '2026-27', fine: '2026-10-01' });
      expect(posto([ex, altroEx]).precedente?.incarico.id).toBe('ex2');
    });

    it('la verifica dell\'ex conta per "Aggiornato…"', () => {
      const aree = organigramma([{ ...ex, verificatoIl: '2026-12-09' }, { ...nuovo, verificatoIl: '2026-12-01' }]);
      expect(ultimaVerifica(aree)).toBe('2026-12-09');
    });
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

  it('la stagione di una data va dal 1 luglio al 30 giugno', () => {
    expect(stagioneDellaData('2026-10-14')).toBe('2026-27');
    expect(stagioneDellaData('2026-07-01')).toBe('2026-27');
    expect(stagioneDellaData('2027-06-30')).toBe('2026-27');
    expect(stagioneDellaData('2026-06-30')).toBe('2025-26');
    expect(stagioneDellaData('2026-12-07T10:30:00.000Z')).toBe('2026-27');
    expect(stagioneDellaData('2026-13-01')).toBeUndefined();
    expect(stagioneDellaData('ieri')).toBeUndefined();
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
