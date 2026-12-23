import { describe, expect, it, vi } from 'vitest';
import { catalogoDiProva } from '../coda/catalogoDiProva';
import { CodaInMemoria } from '../coda/codaInMemoria';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import { valuta, type Bozza } from './bozza';
import { DATI_CAMBIATI, StatoManuale } from './StatoManuale';

const tabelle = righeDaiJson();
const BOZZA: Partial<Bozza> = {
  clubId: 'atalanta', ruoloId: 'direttore-generale', nuova: true, nome: 'Leonardo', cognome: 'Bressanelli',
  fonteTipo: 'conferma-interna', attendibilita: 'media',
};

async function pronto(dopo = vi.fn()) {
  const servizio = new CodaInMemoria({ catalogo: catalogoDiProva(), proposte: [], tabelle });
  const modulo = new StatoManuale(servizio, dopo);
  await modulo.carica();
  modulo.cambia({ tipo: 'nuovo-incarico' });
  modulo.cambia(BOZZA);
  return { servizio, modulo, dopo };
}

const inserite = (s: CodaInMemoria) => s.chiamate.filter((c) => c.startsWith('inserisci'));

describe('invio', () => {
  it('mette in coda una proposta sola, in attesa; nel catalogo non entra niente', async () => {
    const { servizio, modulo, dopo } = await pronto();
    const prima = servizio.catalogo;
    await modulo.invia();
    expect(modulo.leggi().fase).toBe('fatto');
    expect(servizio.proposte).toHaveLength(1);
    expect(servizio.proposte[0]).toMatchObject({ stato: 'in-attesa', tipo: 'nuovo-incarico' });
    expect(servizio.catalogo).toBe(prima);
    expect(dopo).toHaveBeenCalledOnce();
  });

  it('due tocchi di fila scrivono una volta sola', async () => {
    const { servizio, modulo } = await pronto();
    await Promise.all([modulo.invia(), modulo.invia()]);
    expect(inserite(servizio)).toEqual(['inserisci:1']);
  });

  it('senza rete resta sul modulo con il motivo, e si riprova', async () => {
    const { servizio, modulo } = await pronto();
    servizio.rete = false;
    await modulo.invia();
    expect(modulo.leggi()).toMatchObject({ fase: 'modulo', erroreInvio: expect.stringContaining('collegarmi') });
    servizio.rete = true;
    await modulo.invia();
    expect(modulo.leggi().fase).toBe('fatto');
    expect(servizio.proposte).toHaveLength(1);
  });

  it('risposta persa: la proposta è entrata, riprovando non si raddoppia', async () => {
    const { servizio, modulo } = await pronto();
    const scrivi = servizio.inserisci.bind(servizio);
    servizio.inserisci = async (p) => { await scrivi(p); throw new Error('persa'); };
    await modulo.invia();
    expect(modulo.leggi().fase).toBe('modulo');
    await modulo.invia();
    expect(modulo.leggi().fase).toBe('fatto');
    expect(servizio.proposte).toHaveLength(1);
  });

  it('se nel frattempo è cambiato qualcosa non si scrive e si dice', async () => {
    const { servizio, modulo } = await pronto();
    const altro = new StatoManuale(servizio);
    await altro.carica();
    altro.cambia({ tipo: 'nuovo-incarico' });
    altro.cambia({ ...BOZZA, nome: 'Anna', cognome: 'Seconda' });
    await altro.invia();
    await modulo.invia();
    expect(modulo.leggi()).toMatchObject({ fase: 'modulo', erroreInvio: DATI_CAMBIATI });
    expect(servizio.proposte).toHaveLength(1);
    // Il modulo ora vede la coda nuova: il blocco è quello giusto.
    const { bozza, catalogo } = modulo.leggi();
    expect(valuta(bozza, catalogo!).esiti.dove.blocchi[0].testo).toContain('un’altra proposta');
  });

  it('«Aggiungine un’altra» riparte da zero', async () => {
    const { modulo } = await pronto();
    await modulo.invia();
    await modulo.ricomincia();
    expect(modulo.leggi()).toMatchObject({ fase: 'modulo', bozza: { nome: '' } });
    expect(modulo.leggi().bozza.tipo).toBeUndefined();
    expect(modulo.leggi().catalogo).toBeDefined();
  });

  it('catalogo non leggibile: errore con «Riprova»', async () => {
    const modulo = new StatoManuale(new CodaInMemoria({ catalogo: catalogoDiProva(), proposte: [] }));
    await modulo.carica();
    expect(modulo.leggi().erroreLettura).toBeDefined();
  });
});

describe('bozza', () => {
  it('cambiando club si azzerano ruolo e titolare; cambiando tipo anche le date', async () => {
    const { modulo } = await pronto();
    modulo.cambia({ data: '2026-12-01' });
    modulo.cambia({ clubId: 'monza' });
    expect(modulo.leggi().bozza).toMatchObject({ clubId: 'monza', ruoloId: undefined, data: '2026-12-01', nome: 'Leonardo' });
    modulo.cambia({ tipo: 'uscita' });
    expect(modulo.leggi().bozza.data).toBe('');
  });

  it('la scorciatoia prepara l’uscita di chi occupa il ruolo e tiene la fonte', async () => {
    const { modulo } = await pronto();
    modulo.preparaUscita('monza', 'inc-0105');
    expect(modulo.leggi().bozza).toMatchObject({
      tipo: 'uscita', clubId: 'monza', incaricoId: 'inc-0105', data: '', fonteTipo: 'conferma-interna',
    });
  });
});
