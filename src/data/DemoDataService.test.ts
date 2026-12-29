import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from './caricaDemo';
import type { DataService, SchedaClub } from './DataService';
import generati from './demo/generati.json';
import { DemoDataService } from './DemoDataService';
import type { DatiDemo } from './formatoFile';
import { clientFinto } from './supabase/clientFinto';
import { righeDaDati } from './supabase/righeDiProva';
import { SupabaseDataService } from './supabase/SupabaseDataService';

const ORA = new Date('2026-12-08T12:00:00Z');

/** I paesi nei selettori: hanno una competizione. */
const PAESI = ['it', 'ch', 'de', 'en', 'es', 'fr', 'nl', 'be', 'pt', 'at'];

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
type Crea = (d: DatiDemo) => DataService;

/** La stessa batteria sulle due implementazioni: la seconda legge le righe del database ricavate dagli stessi dati. */
const SERVIZI: [string, Crea][] = [
  ['demo', (d) => new DemoDataService(d)],
  ['Supabase', (d) => {
    const righe = righeDaDati(d);
    return new SupabaseDataService(() => clientFinto(righe));
  }],
];

async function tutteLeSchede(s: DataService, d: DatiDemo): Promise<SchedaClub[]> {
  const ids = d.partecipazioni.filter((p) => p.stagione === d.stagione).map((p) => p.clubId);
  return (await Promise.all(ids.map((id) => s.schedaClub(id)))).filter((x): x is SchedaClub => !!x);
}

describe.each(SERVIZI)('servizio dati %s (V1)', (_nome, crea) => {
  const servizio = () => crea(datiProva());

  it('paesi con competizioni, in ordine (Liechtenstein e Monaco non ne hanno)', async () => {
    expect((await servizio().paesi()).map((p) => p.id)).toEqual(PAESI);
  });

  it('competizioni di un paese, dalla più alta, con i gironi', async () => {
    const c = await servizio().competizioni('it');
    expect(c.map((x) => x.id)).toEqual(['serie-a', 'serie-b', 'serie-c', 'serie-d']);
    expect(c[2].gironi.filter((g) => g.incluso).map((g) => g.id)).toEqual(['A', 'B', 'C']);
    expect(c[3].gironi.filter((g) => g.incluso).map((g) => g.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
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

  it('nei dati compaiono nomi, Vacanti e Fonti discordanti', async () => {
    const d = datiProva();
    const posti = (await tutteLeSchede(crea(d), d)).flatMap((s) => s.organigramma.flatMap((a) => a.posti));
    expect(new Set(posti.map((p) => p.stato.tipo))).toEqual(new Set(['nome', 'vacante']));
    expect(posti.some((p) => p.stato.tipo === 'nome' && p.stato.discordanti)).toBe(true);
  });

  it('club inesistente → nessuna scheda', async () => {
    expect(await servizio().schedaClub('nessuno')).toBeUndefined();
  });

  it('fonte di un incarico e di un ruolo vacante', async () => {
    const d = datiProva();
    const s = crea(d);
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
    const s = (await crea(d).schedaClub('vaduz-prova'))!;
    expect(s.paese.id).toBe('li');
    expect(s.competizione.paeseId).toBe('ch');
    expect(s.organigramma.flatMap((a) => a.posti)).toEqual([]); // nessun dato: nessun ruolo
  });

  it('restituisce copie: modificarle non cambia i dati', async () => {
    const s = servizio();
    const a = (await s.schedaClub('lugano'))!;
    a.club.nome = 'Cambiato';
    expect((await s.schedaClub('lugano'))!.club.nome).toBe('Lugano');
  });
});

/** Dati di prova con le classifiche (quindi «oggi») ferme a una data scelta. */
function datiAl(data?: string): DatiDemo {
  const d = datiProva();
  if (data) d.classifiche = d.classifiche.map((k) => ({ ...k, attribuzione: { ...k.attribuzione, dataVersione: data } }));
  return d;
}

describe.each(SERVIZI)('servizio dati %s (V2): Novità', (_nome, crea) => {
  const F3B = ['millesimo', 'imperia', 'celle-varazze', 'lecce', 'inter', 'roma'];
  /** Le date dei dati generati sono «N giorni prima» di quella con cui sono stati generati. */
  const prima = (giorni: number) =>
    new Date(Date.parse(generati.dataRiferimento) - giorni * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const novita = (data = prima(0)) => crea(datiAl(data));

  it('ritrova i cambi dei 6 club di F3b', async () => {
    const cambi = (await novita().novita()).filter((c) => F3B.includes(c.club.id));
    expect(cambi.map((c) => `${c.club.id} ${c.tipo} ${c.ruoloId} ${c.data}`)).toEqual(expect.arrayContaining([
      `millesimo uscita direttore-sportivo ${prima(115)}`,
      `millesimo ruolo-vacante direttore-sportivo ${prima(115)}`,
      `imperia uscita direttore-sportivo ${prima(34)}`,
      `imperia ruolo-vacante direttore-sportivo ${prima(34)}`,
      `celle-varazze uscita direttore-sportivo ${prima(109)}`,
      `celle-varazze ruolo-vacante direttore-sportivo ${prima(109)}`,
      `lecce uscita allenatore ${prima(75)}`,
      `lecce nuovo-incarico allenatore ${prima(61)}`,
      `inter uscita allenatore ${prima(50)}`,
      `inter nuovo-incarico allenatore ${prima(43)}`,
      `roma uscita allenatore ${prima(116)}`,
      `roma nuovo-incarico allenatore ${prima(112)}`,
    ]));
  });

  it('ogni cambio ha ruolo, club, paese, competizione, data e fonte; dal più recente', async () => {
    const cambi = await novita().novita();
    for (const c of cambi) {
      expect([c.ruolo, c.club.id, c.paese.id, c.competizione.id, c.data, c.fonte.id].every(Boolean), c.id).toBe(true);
      expect(!!c.persona).toBe(c.tipo !== 'ruolo-vacante');
    }
    expect(cambi.map((c) => c.data)).toEqual(cambi.map((c) => c.data).sort().reverse());
  });

  it('filtri per paese, competizione, girone e ruolo', async () => {
    const s = novita();
    const inD = await s.novita({ paeseId: 'it', competizioneId: 'serie-d', gironeId: 'A' });
    expect(inD.length).toBeGreaterThan(0);
    expect(inD.every((c) => c.competizione.id === 'serie-d' && c.girone?.id === 'A')).toBe(true);
    const ds = await s.novita({ ruoloId: 'direttore-sportivo' });
    expect(ds.every((c) => c.ruoloId === 'direttore-sportivo' || c.ruoloPrecedenteId === 'direttore-sportivo')).toBe(true);
    expect(ds.map((c) => c.club.id)).toEqual(expect.arrayContaining(['millesimo', 'imperia', 'celle-varazze']));
  });

  it('nessun cambio con questi filtri: elenco vuoto e riepilogo a zero', async () => {
    const s = novita();
    const f = { paeseId: 'ch', competizioneId: 'serie-a' };
    expect(await s.novita(f)).toEqual([]);
    expect(await s.riepilogoSettimana(f)).toMatchObject({ totale: 0 });
  });

  it('«oggi» è la data dei dati e nessun cambio la supera', async () => {
    const s = novita(prima(68));
    expect(await s.dataRiferimento()).toBe(prima(68));
    const cambi = await s.novita();
    expect(cambi.every((c) => c.data <= prima(68))).toBe(true);
    expect(cambi.map((c) => c.club.id)).toContain('roma');
    expect(cambi.map((c) => c.club.id)).not.toContain('imperia');
  });

  it('il riepilogo conta i cambi degli ultimi 7 giorni, con gli stessi filtri', async () => {
    const s = novita(prima(33));
    const f = { competizioneId: 'serie-d' };
    const r = await s.riepilogoSettimana(f);
    expect(r).toMatchObject({ dal: prima(39), al: prima(33) });
    expect(r.totale).toBe((await s.novita(f)).filter((c) => c.data >= r.dal).length);
    expect(r.perTipo.uscita).toBeGreaterThan(0);
    expect(r.perTipo['ruolo-vacante']).toBeGreaterThan(0);
  });

  it('le opzioni dei filtri seguono la scelta', async () => {
    const o = await novita().opzioniNovita({ paeseId: 'it', competizioneId: 'serie-d' });
    expect(o.paesi.map((p) => p.id)).toEqual(PAESI);
    expect(o.competizioni.map((c) => c.id)).toEqual(['serie-a', 'serie-b', 'serie-c', 'serie-d']);
    expect(o.gironi.map((g) => g.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
    expect(o.ruoli.map((r) => r.nome)).toContain('Allenatore Juniores Nazionale U19');
  });
});

describe.each(SERVIZI)('servizio dati %s (V2): Profilo, scelta della persona, Rete, Confronto', (_nome, crea) => {
  const s = () => crea(datiAl());

  it('profilo di chi ha un incarico oggi e di chi ha lasciato', async () => {
    const d = datiAl();
    const lasciato = d.incarichi.find((i) => i.clubId === 'millesimo' && i.fine &&
      !d.incarichi.some((x) => x.personaId === i.personaId && !x.fine))!;
    const attivo = d.incarichi.find((i) => i.clubId === 'millesimo' && !i.fine)!;
    const servizio = crea(d);
    const a = (await servizio.profilo(attivo.personaId))!;
    expect(a.attuale?.club.id).toBe('millesimo');
    expect(a.ultimo).toBeUndefined();
    expect(a.rete.totale).toBeGreaterThan(0);
    expect(a.rete.anteprima.length).toBeLessThanOrEqual(3);
    const l = (await servizio.profilo(lasciato.personaId))!;
    expect(l.attuale).toBeUndefined();
    expect(l.ultimo?.fine).toBe(lasciato.fine);
    expect(await servizio.profilo('nessuno')).toBeUndefined();
  });

  it('scelta della persona: tollera un errore di battitura ed esclude la prima', async () => {
    const d = datiAl();
    const p = d.persone.find((x) => x.cognome.length >= 6)!;
    const sbagliato = p.cognome.slice(0, 2) + p.cognome.slice(3); // una lettera in meno
    const servizio = crea(d);
    const trovate = await servizio.cercaPersone(`${p.nome} ${sbagliato}`);
    expect(trovate.map((t) => t.persona.id)).toContain(p.id);
    expect(trovate.find((t) => t.persona.id === p.id)!.incarico).toBeDefined();
    expect((await servizio.cercaPersone(`${p.nome} ${sbagliato}`, { escludi: p.id })).map((t) => t.persona.id)).not.toContain(p.id);
    expect(await servizio.cercaPersone('  ')).toEqual([]);
  });

  it('rete e grafo; cambiando filtro il grafo non si ricalcola', async () => {
    const d = datiAl();
    const id = d.incarichi.find((i) => i.clubId === 'lugano')!.personaId;
    const servizio = crea(d);
    const grafo = (await servizio.grafoRete(id))!;
    const tutti = (await servizio.rete(id))!;
    expect(tutti.totale).toBe(grafo.nodi.filter((n) => n.tipo === 'persona').length - 1);
    d.incarichi.length = 0; // se ricalcolasse, ora la rete sarebbe vuota
    expect((await servizio.rete(id, 'oggi'))!.totale).toBe(tutti.totale);
    expect(await servizio.rete('nessuno')).toBeUndefined();
  });

  it('confronto tra due persone dello stesso club', async () => {
    const d = datiAl();
    // Due persone che oggi hanno un incarico nello stesso club.
    const [a, b] = d.incarichi.filter((i) => i.clubId === 'lugano' && !i.fine && !i.alla &&
      ['presidente', 'direttore-sportivo', 'allenatore'].includes(i.ruoloId));
    const c = (await s().confronto(a.personaId, b.personaId))!;
    expect(c.inComune.length).toBeGreaterThan(0);
    expect(await s().confronto(a.personaId, a.personaId)).toBeUndefined();
  });

  it('fonte di un periodo della Carriera da calciatore', async () => {
    const d = datiAl();
    const p = d.persone[0];
    d.carriere = [{
      id: 'car-prova', personaId: p.id, clubId: 'lugano', dalla: '2001-02', alla: '2003-04',
      fonteId: d.fonti[0].id, verificatoIl: '2026-12-01', attendibilita: 'media',
    }];
    const servizio = crea(d);
    expect((await servizio.profilo(p.id))!.carriera).toMatchObject([{ club: { id: 'lugano' }, inDemo: true }]);
    expect(await servizio.fonte({ tipo: 'carriera', id: 'car-prova' })).toMatchObject({ ruolo: 'Calciatore', persona: { id: p.id } });
  });
});
