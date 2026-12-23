// Dalla scelta del file alla coda, sul servizio vero della coda (con un Supabase finto che ha i dati della semina).
import { describe, expect, it } from 'vitest';
import { clienteCodaFinto, type ClienteCodaFinto } from '../coda/clienteCodaFinto';
import { CodaSupabase } from '../coda/codaSupabase';
import { StatoCoda } from '../coda/StatoCoda';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import { BLOCCO, StatoImporto, type FaseImporto } from './StatoImporto';
import { csvDaRighe, fileDiProva, riga, type RigaDiProva } from './provaFile';

const semina = righeDaiJson();

const nuovoCliente = () => clienteCodaFinto({ ...structuredClone(semina), proposte: [] } as never);

function prepara(client: ClienteCodaFinto = nuovoCliente()) {
  const coda = new StatoCoda(new CodaSupabase(client));
  const importo = new StatoImporto(coda.servizio, () => { void coda.dopoImport(); });
  return { client, coda, importo };
}

/** `n` righe diverse che entrano tutte: un ruolo multiplo, persone nuove. */
const molte = (n: number): RigaDiProva[] =>
  Array.from({ length: n }, (_, i) => riga({ ruolo: 'Scouting', nome: 'Inventato', cognome: `Numero${i}` }));

const scegli = (importo: StatoImporto, righe: RigaDiProva[]) =>
  importo.scegli(fileDiProva('prova.csv', csvDaRighe(righe)));

function fase<T extends FaseImporto['tipo']>(importo: StatoImporto, tipo: T): Extract<FaseImporto, { tipo: T }> {
  const f = importo.leggi();
  expect(f.tipo).toBe(tipo);
  return f as Extract<FaseImporto, { tipo: T }>;
}

const inCoda = (client: ClienteCodaFinto) => client.tabelle.proposte.length;

describe('dal file alla coda', () => {
  it('prima l’anteprima, senza scrivere; poi in coda e il numero sull’ingresso si aggiorna', async () => {
    const { client, coda, importo } = prepara();
    await coda.impostaRuolo('admin');
    await scegli(importo, [riga(), riga({ ruolo: 'Presidente', nome: 'Roberto', cognome: 'Sormani' })]);
    expect(fase(importo, 'anteprima').anteprima.entrano).toHaveLength(1);
    expect(client.inserimenti).toEqual([]);

    await importo.conferma();
    expect(fase(importo, 'fatto')).toMatchObject({ scritte: 1, saltate: 0 });
    expect(client.inserimenti).toHaveLength(1);
    expect(client.inserimenti[0].tabella).toBe('proposte');
    expect(client.inserimenti[0].righe[0]).toEqual({
      organizzazione_id: semina.organizzazioni[0].id, tipo: 'nuovo-incarico', attendibilita: 'alta',
      contenuto: expect.objectContaining({ prima: null }), fonte: expect.objectContaining({ tipo: 'sito-ufficiale' }),
      nota: 'Verificato il 20/12/2026',
    });
    // Nel catalogo non si scrive: solo `proposte`, e nessuna chiamata alla funzione di approvazione.
    expect(client.chiamateRpc).toEqual([]);
    expect(client.aggiornamenti).toEqual([]);
    await Promise.resolve();
    await new Promise((ok) => setTimeout(ok, 0));
    expect(coda.leggi().inAttesa).toBe(1);
  });

  it('lo stesso file due volte: la seconda volta tutte «già in coda»', async () => {
    const righe = [
      riga(),
      riga({ club: 'Monza', ruolo: 'Allenatore prima squadra', stato: 'Vacante', nome: '', cognome: '' }),
      riga({ ruolo: 'DS', nome: 'Nicola', cognome: 'Redaelli', al: '2026-12-10' }),
      riga({ ruolo: 'Co-presidente', nome: 'Anna', cognome: 'Seconda' }),
    ];
    const prima = prepara();
    await scegli(prima.importo, righe);
    await prima.importo.conferma();
    expect(fase(prima.importo, 'fatto').scritte).toBe(4);

    const seconda = prepara(prima.client);
    await scegli(seconda.importo, righe);
    const a = fase(seconda.importo, 'anteprima').anteprima;
    expect(a.entrano).toEqual([]);
    expect(a.inCoda.map((v) => v.riga)).toEqual([2, 3, 4, 5]);
    await seconda.importo.conferma();
    expect(inCoda(prima.client)).toBe(4);
  });

  it(`scrive a blocchi di ${BLOCCO}`, async () => {
    const { client, importo } = prepara();
    await scegli(importo, molte(450));
    await importo.conferma();
    expect(client.inserimenti.map((i) => i.righe.length)).toEqual([200, 200, 50]);
    expect(fase(importo, 'fatto').scritte).toBe(450);
  });

  it('errore a metà: dice quante sono entrate, «Riprova» scrive solo le altre', async () => {
    const { client, importo } = prepara();
    client.rispostaInsert = (n) => (n === 2 ? { error: { message: 'TypeError: Failed to fetch' } } : undefined);
    await scegli(importo, molte(450));
    await importo.conferma();
    expect(fase(importo, 'interrotta')).toMatchObject({ scritte: 200, totale: 450, errore: expect.stringContaining('collegarmi') });
    expect(inCoda(client)).toBe(200);

    await importo.riprova();
    expect(fase(importo, 'fatto')).toMatchObject({ scritte: 450, saltate: 0 });
    expect(inCoda(client)).toBe(450);
    expect(client.inserimenti.map((i) => i.righe.length)).toEqual([200, 200, 200, 50]);
  });

  it('se il blocco è entrato ma la risposta si è persa, non lo riscrive', async () => {
    const { client, importo } = prepara();
    client.rispostaInsert = (n) => (n === 2 ? { error: { message: 'network timeout' }, scriveLoStesso: true } : undefined);
    await scegli(importo, molte(450));
    await importo.conferma();
    await importo.riprova();
    expect(fase(importo, 'fatto').scritte).toBe(450);
    expect(inCoda(client)).toBe(450);
  });

  it('se la coda cambia tra anteprima e conferma non si duplica', async () => {
    const primo = prepara();
    const secondo = prepara(primo.client);
    await scegli(primo.importo, molte(3));
    await scegli(secondo.importo, molte(3));
    await primo.importo.conferma();
    await secondo.importo.conferma();
    expect(inCoda(primo.client)).toBe(3);
    expect(secondo.client.inserimenti).toHaveLength(1);
  });

  it('un file sbagliato riporta alla scelta con la frase; un errore di lettura dei dati senza testi tecnici', async () => {
    const { client, importo } = prepara();
    await importo.scegli(fileDiProva('a.pdf', 'x'));
    expect(fase(importo, 'scelta').errore).toBe('Scegli un file .xlsx oppure .csv.');

    client.erroreLettura = () => ({ message: 'relation "club" does not exist', code: '42P01' });
    await scegli(importo, [riga()]);
    expect(fase(importo, 'scelta').errore).not.toMatch(/relation|42P01/);
  });

  it('niente da mettere in coda: confermare non scrive', async () => {
    const { client, importo } = prepara();
    await scegli(importo, [riga({ club: 'Boh' })]);
    await importo.conferma();
    fase(importo, 'anteprima');
    expect(client.inserimenti).toEqual([]);
    importo.annulla();
    fase(importo, 'scelta');
  });
});
