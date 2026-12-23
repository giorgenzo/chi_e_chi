import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from './caricaDemo';
import { verificaCoerenza } from './coerenza';
import clubReali from './demo/club-reali.json';
import { DemoDataService } from './DemoDataService';
import type { FileClub } from './formatoFile';

/** I club della stagione 2026-27 di Serie A, B, C e D (v0.3b): quelli nuovi non hanno persone. */
describe('club reali 2026-27', () => {
  const d = caricaDatiDemo(new Date('2026-12-23T12:00:00Z'));
  const stagione = d.partecipazioni.filter((p) => p.stagione === d.stagione);
  const quanti = (competizioneId: string, gironeId?: string) =>
    stagione.filter((p) => p.competizioneId === competizioneId && p.gironeId === gironeId).length;
  const nuovi = new Set((clubReali as FileClub).partecipazioni.map((p) => p.clubId));

  it('20 in Serie A e B, 3 × 20 in Serie C, 9 × 18 in Serie D', () => {
    expect(quanti('serie-a')).toBe(20);
    expect(quanti('serie-b')).toBe(20);
    for (const g of ['A', 'B', 'C']) expect(quanti('serie-c', g), `C ${g}`).toBe(20);
    for (const g of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) expect(quanti('serie-d', g), `D ${g}`).toBe(18);
  });

  it('nessun club in due gironi della stessa stagione e nessun id ripetuto', () => {
    expect(new Set(stagione.map((p) => p.clubId)).size).toBe(stagione.length);
    expect(new Set(d.club.map((c) => c.id)).size).toBe(d.club.length);
    expect(verificaCoerenza(d)).toEqual([]);
  });

  it('i club nuovi non hanno persone; quelli ripresi dallo Storico non ne hanno oggi', () => {
    const aggiunti = new Set((clubReali as FileClub).club.map((c) => c.id));
    expect([aggiunti.size, nuovi.size]).toEqual([214, 224]);
    for (const dato of [...d.incarichi, ...d.vacanti, ...d.carriere]) expect(aggiunti.has(dato.clubId), dato.id).toBe(false);
    for (const i of d.incarichi) if (nuovi.has(i.clubId)) expect(i.alla && i.alla < d.stagione || i.fine, i.id).toBeTruthy();
    for (const v of d.vacanti) expect(nuovi.has(v.clubId), v.id).toBe(false);
  });

  it('nelle classifiche i punti non crescono scendendo e le posizioni vanno da 1 a N', () => {
    for (const k of d.classifiche) {
      const dove = `${k.competizioneId}/${k.gironeId ?? '-'}`;
      expect(k.righe.map((r) => r.posizione), dove).toEqual(k.righe.map((_, i) => i + 1));
      k.righe.slice(1).forEach((r, i) => expect(r.punti, dove).toBeLessThanOrEqual(k.righe[i].punti));
    }
  });

  it('un girone senza classifica ha comunque i suoi 18 club, in ordine alfabetico', async () => {
    const s = new DemoDataService(d);
    for (const g of ['C', 'F']) {
      expect(await s.classifica('serie-d', g), g).toBeUndefined();
      const club = (await s.clubDelGirone('serie-d', g))!;
      expect(club, g).toHaveLength(18);
      expect(club.map((c) => c.nome)).toEqual(club.map((c) => c.nome).sort((a, b) => a.localeCompare(b, 'it')));
    }
    expect(await s.clubDelGirone('serie-d')).toBeUndefined();
  });

  it('un club senza persone ha la sua scheda, con la classifica e l’organigramma vuoto', async () => {
    const scheda = (await new DemoDataService(d).schedaClub('palermo'))!;
    expect(scheda.etichetta).toBe('Serie B');
    expect(scheda.classifica).toBeDefined();
    expect(scheda.organigramma.flatMap((a) => a.posti)).toEqual([]);
    expect(scheda.ultimaVerifica).toBeUndefined();
  });
});
