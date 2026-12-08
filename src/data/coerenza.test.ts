import { describe, expect, it } from 'vitest';
import { TIPI_ZONA } from '../domain/etichette';
import { costruisciOrganigramma } from '../domain/organigramma';
import { inStagione } from '../domain/stagioni';
import { caricaDatiDemo } from './caricaDemo';
import { verificaCoerenza } from './coerenza';
import type { DatiDemo } from './formatoFile';

const ORA = new Date('2026-12-08T12:00:00Z');
const dati = () => caricaDatiDemo(ORA);

describe('coerenza dei dati della demo', () => {
  const d = dati();
  const clubDellaStagione = d.partecipazioni.filter((p) => p.stagione === d.stagione).map((p) => p.clubId);

  it('nessun problema segnalato dalla verifica completa', () => {
    expect(verificaCoerenza(d)).toEqual([]);
  });

  it('ci sono i 3 club d\'esempio e ogni competizione ha almeno un club', () => {
    expect(clubDellaStagione).toEqual(expect.arrayContaining(['atalanta', 'biellese', 'lugano']));
    for (const c of d.competizioni) expect(d.partecipazioni.some((p) => p.competizioneId === c.id)).toBe(true);
  });

  it('ogni ruolo dell\'organigramma ha un nome, Non trovato o Vacante', () => {
    for (const p of d.partecipazioni) {
      const competizione = d.competizioni.find((c) => c.id === p.competizioneId)!;
      const aree = costruisciOrganigramma({
        ruoli: d.ruoli, competizione, stagione: d.stagione,
        incarichi: d.incarichi.filter((i) => i.clubId === p.clubId),
        vacanti: d.vacanti.filter((v) => v.clubId === p.clubId),
        persona: (id) => d.persone.find((x) => x.id === id),
      });
      const posti = aree.flatMap((a) => a.posti);
      expect(posti.length).toBe(d.ruoli.length);
      for (const { stato } of posti) {
        expect(['nome', 'non-trovato', 'vacante']).toContain(stato.tipo);
        if (stato.tipo === 'nome') expect(stato.voci.length).toBeGreaterThan(0);
      }
    }
  });

  it('nessuna persona ha due incarichi attuali', () => {
    const attuali = d.incarichi.filter((i) => inStagione(d.stagione, i.dalla, i.alla)).map((i) => i.personaId);
    expect(new Set(attuali).size).toBe(attuali.length);
  });

  it('ogni incarico ha una fonte esistente e un\'attendibilità', () => {
    const fonti = new Set(d.fonti.map((f) => f.id));
    for (const i of d.incarichi) {
      expect(fonti.has(i.fonteId)).toBe(true);
      expect(['alta', 'media', 'fonti-discordanti']).toContain(i.attendibilita);
      expect(i.verificatoIl).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
    for (const v of d.vacanti) expect(fonti.has(v.fonteId)).toBe(true);
  });

  it('le zone sono solo dei 4 tipi ammessi', () => {
    const zone = d.competizioni.flatMap((c) => [...c.zone, ...c.gironi.flatMap((g) => g.zone ?? [])]);
    expect(zone.length).toBeGreaterThan(0);
    for (const z of zone) expect(TIPI_ZONA).toContain(z.tipo);
  });

  it('nei dati d\'esempio compaiono tutti e tre gli stati e le Fonti discordanti', () => {
    expect(d.vacanti.length).toBeGreaterThan(0);
    expect(d.incarichi.some((i) => i.attendibilita === 'fonti-discordanti')).toBe(true);
    expect(d.incarichi.some((i) => i.attendibilita === 'media')).toBe(true);
  });
});

describe('la verifica di coerenza trova gli errori', () => {
  const conModifica = (f: (d: DatiDemo) => void) => { const d = structuredClone(dati()); f(d); return verificaCoerenza(d); };

  it('persona con due incarichi attuali', () => {
    const errori = conModifica((d) => { d.incarichi.push({ ...d.incarichi[0], id: 'doppio', ruoloId: 'presidente', clubId: 'lugano' }); });
    expect(errori.some((e) => e.includes('incarichi attuali'))).toBe(true);
  });

  it('incarico senza fonte o senza attendibilità', () => {
    expect(conModifica((d) => { d.incarichi[0].fonteId = ''; }).some((e) => e.includes('senza fonte'))).toBe(true);
    expect(conModifica((d) => { (d.incarichi[0] as { attendibilita: string }).attendibilita = 'non-verificato'; })
      .some((e) => e.includes('attendibilità'))).toBe(true);
  });

  it('zona di un tipo non ammesso', () => {
    const errori = conModifica((d) => { (d.competizioni[0].zone as { tipo: string; da: number; a: number }[]).push({ tipo: 'europa', da: 1, a: 4 }); });
    expect(errori.some((e) => e.includes('non ammesso'))).toBe(true);
  });

  it('ruolo vacante che ha anche un nome', () => {
    const errori = conModifica((d) => {
      const i = d.incarichi[0];
      d.vacanti.push({ id: 'v-x', clubId: i.clubId, ruoloId: i.ruoloId, stagione: d.stagione, fonteId: i.fonteId, verificatoIl: i.verificatoIl });
    });
    expect(errori.some((e) => e.includes('ha anche un nome'))).toBe(true);
  });
});
