import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from './caricaDemo';
import type { SchedaClub } from './DataService';
import { DemoDataService } from './DemoDataService';
import type { DatiDemo } from './formatoFile';

const ORA = new Date('2026-12-08T12:00:00Z');

/**
 * Dati veri della demo con classifiche fissate dal test: così i test non dipendono
 * dall'istantanea (che F2c sostituisce) né dai dati generati (che cambiano con il seme).
 */
function datiProva(): DatiDemo {
  const d = caricaDatiDemo(ORA);
  const a = d.classifiche[0].attribuzione;
  d.classifiche = [
    { competizioneId: 'serie-d', stagione: d.stagione, gironeId: 'A', attribuzione: a, righe: [{ clubId: 'biellese', posizione: 3, punti: 26, giocate: 14 }] },
    { competizioneId: 'super-league', stagione: d.stagione, attribuzione: a, righe: [{ clubId: 'lugano', posizione: 11, punti: 15, giocate: 17 }] },
    { competizioneId: 'serie-a', stagione: d.stagione, attribuzione: a, righe: [{ clubId: 'atalanta', posizione: 19, punti: 9, giocate: 14 }] },
  ];
  return d;
}
const servizio = () => new DemoDataService(datiProva());

async function tutteLeSchede(s: DemoDataService, d: DatiDemo): Promise<SchedaClub[]> {
  const ids = d.partecipazioni.filter((p) => p.stagione === d.stagione).map((p) => p.clubId);
  return (await Promise.all(ids.map((id) => s.schedaClub(id)))).filter((x): x is SchedaClub => !!x);
}

describe('servizio dati della demo (V1)', () => {
  it('paesi con competizioni, in ordine (il Liechtenstein non ha competizioni)', async () => {
    expect((await servizio().paesi()).map((p) => p.id)).toEqual(['it', 'ch']);
  });

  it('competizioni di un paese, dalla più alta, con i gironi', async () => {
    const c = await servizio().competizioni('it');
    expect(c.map((x) => x.id)).toEqual(['serie-a', 'serie-d']);
    expect(c[1].gironi.filter((g) => g.incluso).map((g) => g.id)).toEqual(['A']);
  });

  it('classifica di un girone con zone, etichetta e attribuzione', async () => {
    const k = (await servizio().classifica('serie-d', 'A'))!;
    expect(k.etichetta).toBe('Serie D Girone A');
    expect(k.righe[0]).toMatchObject({ posizione: 3, club: { id: 'biellese' }, zona: { tipo: 'playoff' } });
    expect(k.attribuzione.licenza).toBe('CC BY-SA 4.0');
  });

  it('zone con etichetta propria e zone della competizione', async () => {
    expect((await servizio().classifica('super-league'))!.righe[0].zona).toMatchObject({ tipo: 'salvezza', etichetta: 'Spareggio' });
    expect((await servizio().classifica('serie-a'))!.righe[0].zona).toMatchObject({ tipo: 'retrocessione' });
  });

  it('girone non incluso o mancante → nessuna classifica', async () => {
    expect(await servizio().classifica('serie-d', 'B')).toBeUndefined();
    expect(await servizio().classifica('serie-d')).toBeUndefined();
    expect(await servizio().classifica('inesistente')).toBeUndefined();
  });

  it('scheda club: competizione, girone, classifica, nome della squadra giovanile', async () => {
    const s = (await servizio().schedaClub('biellese'))!;
    expect(s.etichetta).toBe('Serie D Girone A');
    expect(s.classifica).toMatchObject({ posizione: 3, punti: 26, zona: { tipo: 'playoff' } });
    expect(s.organigramma.flatMap((a) => a.posti).map((p) => p.etichetta)).toContain('Allenatore Juniores Nazionale U19');
    expect(s.ultimaVerifica).toBeDefined();
  });

  it('nei dati compaiono i tre stati e le Fonti discordanti', async () => {
    const d = datiProva();
    const posti = (await tutteLeSchede(new DemoDataService(d), d)).flatMap((s) => s.organigramma.flatMap((a) => a.posti));
    expect(new Set(posti.map((p) => p.stato.tipo))).toEqual(new Set(['nome', 'non-trovato', 'vacante']));
    expect(posti.some((p) => p.stato.tipo === 'nome' && p.stato.discordanti)).toBe(true);
  });

  it('club inesistente → nessuna scheda', async () => {
    expect(await servizio().schedaClub('nessuno')).toBeUndefined();
  });

  it('fonte di un incarico e di un ruolo vacante', async () => {
    const d = datiProva();
    const s = new DemoDataService(d);
    const i = d.incarichi[0];
    const f = (await s.fonte({ tipo: 'incarico', id: i.id }))!;
    expect(f.persona?.id).toBe(i.personaId);
    expect(f.club.id).toBe(i.clubId);
    expect(f.attendibilita).toBe(i.attendibilita);
    expect(f.fonte.indirizzo).not.toMatch(/^https?:/); // fonti inventate: testo, non link

    const v = (await s.fonte({ tipo: 'vacante', id: d.vacanti[0].id }))!;
    expect(v.persona).toBeUndefined();
    expect(v.attendibilita).toBeUndefined();
    expect(await s.fonte({ tipo: 'incarico', id: 'nessuno' })).toBeUndefined();
  });

  it('il paese del club può essere diverso da quello della competizione (Vaduz)', async () => {
    const d = datiProva();
    d.club.push({ id: 'vaduz-prova', nome: 'Vaduz', citta: 'Vaduz', paeseId: 'li' });
    d.partecipazioni.push({ clubId: 'vaduz-prova', competizioneId: 'super-league', stagione: d.stagione });
    const s = (await new DemoDataService(d).schedaClub('vaduz-prova'))!;
    expect(s.paese.id).toBe('li');
    expect(s.competizione.paeseId).toBe('ch');
    expect(s.organigramma.flatMap((a) => a.posti).every((p) => p.stato.tipo === 'non-trovato')).toBe(true);
  });

  it('restituisce copie: modificarle non cambia i dati', async () => {
    const s = servizio();
    const a = (await s.schedaClub('lugano'))!;
    a.club.nome = 'Cambiato';
    expect((await s.schedaClub('lugano'))!.club.nome).toBe('Lugano');
  });
});
