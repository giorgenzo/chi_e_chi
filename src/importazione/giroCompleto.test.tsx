// Tutto il giro dei campi nuovi: le righe d'esempio del modello 3 (estero, inventate) → anteprima → coda →
// approvazione → scheda club, profilo e pannello Fonte.
import { readFileSync } from 'node:fs';
import { readSheet } from 'read-excel-file/universal';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CodaInMemoria } from '../coda/codaInMemoria';
import { DettagliFonte } from '../components/PannelloFonte';
import { DemoDataService } from '../data/DemoDataService';
import { componiDaRighe } from '../data/supabase/mappe';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import { CorpoProfilo } from '../screens/profilo/VistaProfilo';
import { ElencoPersone, RuoliArea } from '../screens/scheda/VistaScheda';
import { preparaAnteprima } from './anteprima';
import { daTabella } from './lettura';

const OGGI = '2026-12-29';
const nulla = () => {};
const testo = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Le righe del foglio «Esempi» del modello (la riga vuota e la nota in fondo restano fuori). */
async function righeDelModello() {
  const dati = readFileSync(new URL('./prove/Modello-3-Estero-mercato-Italia.xlsx', import.meta.url));
  const [testata, ...righe] = await readSheet(new Uint8Array(dati).buffer, 'Esempi');
  const fine = righe.findIndex((r) => r.every((v) => v === null));
  return daTabella([testata, ...righe.slice(0, fine)]);
}

/** Le righe del database con in più il club inventato del modello, in un campionato estero. */
function tabelle() {
  const t = righeDaiJson();
  t.paesi.push({ id: 'en', nome: 'Inghilterra', ordine: 9 });
  t.competizioni.push({
    id: 'premier-league', paese_id: 'en', nome: 'Premier League', livello: 1, squadra_giovanile_principale: 'U21',
    squadre_giovanili: null, zone: [],
  });
  t.club.push({ id: 'fakeham', nome: 'Fakeham Town', citta: 'Fakeham', paese_id: 'en', colori: null, sigla: null });
  t.partecipazioni.push({ club_id: 'fakeham', competizione_id: 'premier-league', stagione: '2026-27', girone_id: null });
  return t;
}

async function approvato() {
  const t = tabelle();
  const anteprima = preparaAnteprima(await righeDelModello(), t, [], OGGI);
  const coda = new CodaInMemoria({ catalogo: componiDaRighe(t), proposte: [], oggi: OGGI, tabelle: t });
  await coda.inserisci(anteprima.entrano.map((v) => v.proposta));
  for (const p of (await coda.leggi()).proposte) await coda.approva(p.id);
  const c = coda.catalogo;
  const servizio = new DemoDataService({ ...componiDaRighe(t), persone: c.persone, fonti: c.fonti as never, incarichi: c.incarichi });
  const scheda = (await servizio.schedaClub('fakeham'))!;
  const posti = scheda.organigramma.find((a) => a.area === 'prima-squadra')!.posti;
  const idDi = (cognome: string) => c.persone.find((p) => p.cognome === cognome)!.id;
  return { anteprima, servizio, posti, idDi };
}

describe('dal modello 3 alla scheda club', () => {
  it('le tre righe entrano senza avvisi sul responsabile', async () => {
    const { anteprima } = await approvato();
    expect(anteprima.entrano.map((v) => v.motivo)).toEqual(['Persona nuova.', 'Persona nuova.', 'Persona nuova.']);
    expect([...anteprima.dubbi, ...anteprima.scartate]).toEqual([]);
  });

  it('la scheda mostra qualifica ufficiale, aree e responsabile collegato', async () => {
    const { posti, idDi } = await approvato();
    const aperti: string[] = [];
    const h = renderToStaticMarkup(
      <RuoliArea area="prima-squadra" posti={posti} onFonte={nulla} onElenco={nulla} onProfilo={(id) => aperti.push(id)} />);
    expect(testo(h)).toContain('Direttore sportivo John Sample Sporting Director');
    expect(testo(h)).toContain(
      'Peter Mockley Head of International Recruitment Segue: Italia, Spagna, Portogallo Risponde a: John Sample');
    // Lo scout non ha scritto l'area: vale quella del ruolo «Scout area Italia».
    expect(testo(h)).toContain('Andrea Provetti Scout, Italy Segue: Italia Risponde a: Peter Mockley');
    expect(h).toContain('aria-label="Risponde a Peter Mockley. Apri il profilo"');
    // Due tasti affiancati, mai uno dentro l'altro.
    expect(h).not.toMatch(/<button(?:(?!<\/button>).)*<button/);
    expect(idDi('Mockley')).not.toBe(idDi('Sample'));
    const elenco = renderToStaticMarkup(
      <ElencoPersone posto={posti.find((p) => p.ruolo.id === 'scout-area-italia')!} onFonte={nulla} onProfilo={nulla} />);
    expect(testo(elenco)).toContain('Risponde a: Peter Mockley');
  });

  it('profilo e pannello Fonte: stessi dati, con la data di verifica della fonte', async () => {
    const { servizio, idDi } = await approvato();
    const profilo = (await servizio.profilo(idDi('Provetti')))!;
    expect(profilo.attuale?.dettagli).toEqual({
      dicitura: 'Scout, Italy', area: ['Italia'], responsabile: { nome: 'Peter Mockley', personaId: idDi('Mockley') },
    });
    const h = renderToStaticMarkup(
      <CorpoProfilo p={profilo} onFonte={nulla} onClub={nulla} onPersona={nulla} onRete={nulla} onConfronta={nulla} />);
    expect(testo(h)).toContain('Scout, Italy dal 2026-27');
    expect(h).not.toMatch(/<button(?:(?!<\/button>).)*<button/);
    expect(testo(h)).toContain('Segue: Italia');
    expect(testo(h)).toContain('Risponde a: Peter Mockley');

    const fonte = (await servizio.fonte(profilo.attuale!.rif))!;
    expect(fonte.verificatoIl).toBe('2026-12-27');
    const pannello = testo(renderToStaticMarkup(<DettagliFonte d={fonte} />));
    expect(pannello).toContain('Qualifica ufficiale: Scout, Italy');
    expect(pannello).toContain('Verificato il 27/12/2026');
  });
});
