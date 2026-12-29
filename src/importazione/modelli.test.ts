// I quattro modelli Excel dati al procuratore (prove/, copie di quelli generati nel repository privato: solo nomi di
// club ed esempi inventati): intestazioni e voci dei menu devono essere tutte riconosciute dall'import.
import { readFileSync } from 'node:fs';
import { readSheet } from 'read-excel-file/universal';
import { describe, expect, it } from 'vitest';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import { stagioneValida } from '../domain/stagioni';
import { daTabella, FOGLIO } from './lettura';
import { leggiQualifica, riconosciRuolo, riconoscitoreClub } from './riconoscimento';
import { chiave } from './testo';

const MODELLI = [
  'Modello-1-Italia-prima-squadra', 'Modello-2-Italia-settore-giovanile', 'Modello-3-Estero-mercato-Italia',
  'Modello-4-Aggiornamenti',
];

/** Come si può scrivere una competizione: il nome, o il nome con il paese («Bundesliga (Austria)»). */
function nomiCompetizioni(): Set<string> {
  const t = righeDaiJson();
  const paese = new Map(t.paesi.map((p) => [p.id, p.nome]));
  return new Set(t.competizioni.flatMap((c) => [c.nome, `${c.nome} (${paese.get(c.paese_id)})`]));
}

const AMMESSI: Record<string, (v: string) => boolean> = {
  Attendibilità: (v) => ['Alta', 'Media', 'Fonti discordanti', 'Da verificare'].includes(v),
  'Tipo fonte': (v) => ['Sito ufficiale', 'Comunicato', 'Articolo', 'Conferma interna'].includes(v),
  Stagione: stagioneValida,
  Stato: (v) => ['nome', 'vacante', 'non trovato'].includes(chiave(v)),
  'Squadra seguita': (v) => leggiQualifica(v) !== null,
  Girone: (v) => /^[A-I]$/.test(v),
  Competizione: (v) => nomiCompetizioni().has(v),
};

const apri = (nome: string) => new Uint8Array(readFileSync(new URL(`./prove/${nome}.xlsx`, import.meta.url))).buffer;

/** Le voci dei menu a elenco fisso: le prime colonne del foglio «Elenchi», fino alla prima vuota. */
async function menu(nome: string): Promise<Map<string, string[]>> {
  const [testata, ...righe] = await readSheet(apri(nome), 'Elenchi');
  const fine = testata.indexOf(null);
  return new Map(testata.slice(0, fine).map((titolo, i) =>
    [String(titolo), righe.flatMap((r) => (r[i] ? [String(r[i])] : []))]));
}

/** I menu dei club: le colonne dopo la prima vuota, una per competizione («Serie C A» = Serie C, girone A). */
async function menuClub(nome: string) {
  const [testata, ...righe] = await readSheet(apri(nome), 'Elenchi');
  return testata.slice(testata.indexOf(null) + 1).map((titolo, i) => {
    const colonna = testata.indexOf(null) + 1 + i;
    const [, competizione, girone = ''] = /^(.+?)(?: ([A-I]))?$/.exec(String(titolo))!;
    return { competizione, girone, club: righe.flatMap((r) => (r[colonna] ? [String(r[colonna])] : [])) };
  });
}

/** I club che nel database hanno un nome diverso da quello dei dati demo: i menu usano quello del database. */
const NOMI_NEL_DATABASE: Record<string, string> = {
  chievo: 'Chievo Verona', rovato: 'Rovato Vertovese', 'pro-patria': 'Aurora Pro Patria', 'seravezza-pozzi': 'Seravezza',
  'tau-altopascio': 'Tau Calcio Altopascio', 'montecchio-gallo': 'K-Sport Montecchio Gallo',
  forsempronese: 'Fossombrone (Forsempronese)', ischia: 'Ischia', alcione: 'Alcione Milano', novara: 'Novara FC',
  'real-aversa': 'Puteoli Real Normanna', 'vigor-campagnano': 'Viterbese (V. Campagnano Gialloblù)', 'lavarian-mortean': 'LME',
};

function tabelleDelDatabase() {
  const t = righeDaiJson();
  t.club = t.club.map((c) => ({ ...c, nome: NOMI_NEL_DATABASE[c.id] ?? c.nome }));
  return t;
}

describe.each(MODELLI)('%s', (nome) => {
  it('tutte le intestazioni sono riconosciute', async () => {
    const [testata] = await readSheet(apri(nome), FOGLIO);
    const f = daTabella([testata, testata.map(() => 'x')]);
    expect(f.celleScartate).toBe(0);
    expect(Object.keys(f.righe[0].celle)).toHaveLength(testata.length);
  });

  it('ogni voce del menu «Ruolo», tranne «Altro», porta a un ruolo dell’app', async () => {
    const ruoli = new Set(righeDaiJson().ruoli.map((r) => r.id));
    const voci = (await menu(nome)).get('Ruolo')!;
    expect(voci.length).toBeGreaterThan(10);
    const senza = voci.filter((v) => !v.startsWith('Altro') && !ruoli.has(riconosciRuolo(v)?.ruoloId ?? ''));
    expect(senza).toEqual([]);
  });

  it('ogni club dei menu si riconosce', async () => {
    const riconosci = riconoscitoreClub(tabelleDelDatabase(), '2026-27');
    const colonne = await menuClub(nome);
    const ignoti = colonne.flatMap(({ competizione, girone, club }) =>
      club.filter((c) => !('id' in riconosci(c, competizione, girone))).map((c) => `${competizione} ${girone}: ${c}`));
    expect(colonne.flatMap((c) => c.club).length).toBeGreaterThan(100);
    expect(ignoti).toEqual([]);
  });

  it('ogni valore degli altri menu è ammesso', async () => {
    for (const [titolo, voci] of await menu(nome)) {
      if (titolo === 'Ruolo') continue;
      expect(AMMESSI[titolo], titolo).toBeDefined();
      expect(voci.filter((v) => !AMMESSI[titolo](v)), titolo).toEqual([]);
    }
  });
});
