// Lo stato della schermata: elenco, filtro, approva, scarta, errori. Senza rete e senza browser, con la coda in memoria.
import { describe, expect, it, vi } from 'vitest';
import { ricavaCambi } from '../domain/novita';
import { catalogoDiProva, indiceDelCatalogo, proposta } from './catalogoDiProva';
import { CodaInMemoria } from './codaInMemoria';
import { StatoCoda } from './StatoCoda';
import type { DatiCoda, ServizioCoda } from './servizio';
import type { Proposta } from './tipi';

const OGGI = '2026-12-13';

let ordine = 0;
/** Ogni proposta è creata un minuto dopo la precedente: l'ultima scritta è la più recente. */
const nuovo = (id: string, altro: Partial<Proposta> = {}, dopo: object = {}) =>
  proposta(id, {
    tipo: 'nuovo-incarico', prima: null,
    dopo: { persona: { nome: 'Nina', cognome: 'Zeta' }, clubId: 'y', ruoloId: 'direttore-generale', dalla: '2026-27', inizio: '2026-12-05', ...dopo },
  }, { creataIl: `2026-12-10T10:${String(++ordine).padStart(2, '0')}:00Z`, ...altro });

function prepara(proposte: Proposta[], opzioni: { puoDecidere?: boolean } = {}) {
  const servizio = new CodaInMemoria({ catalogo: catalogoDiProva(), proposte, utenteId: 'utente-1', oggi: OGGI, ...opzioni });
  const dopoModifica = vi.fn();
  return { servizio, dopoModifica, stato: new StatoCoda(servizio, dopoModifica) };
}

describe('ruolo e ingresso', () => {
  it('un Admin ha il numero delle proposte in attesa', async () => {
    const { stato } = prepara([nuovo('a'), nuovo('bb'), nuovo('c', { stato: 'scartata' })]);
    expect(stato.leggi().ruolo).toBeUndefined();
    await stato.impostaRuolo('admin');
    expect(stato.leggi()).toMatchObject({ ruolo: 'admin', inAttesa: 3 - 1 });
  });

  it('un Collaboratore (o chi non si riesce a riconoscere) non fa nemmeno una richiesta alla coda', async () => {
    for (const ruolo of ['collaboratore', null] as const) {
      const { stato, servizio } = prepara([nuovo('a')]);
      await stato.impostaRuolo(ruolo);
      expect(stato.leggi().ruolo).toBe(ruolo);
      expect(stato.leggi().inAttesa).toBeUndefined();
      expect(servizio.chiamate).toEqual([]);
    }
  });

  it('se il numero non arriva, l’ingresso resta senza e non succede altro', async () => {
    const { stato, servizio } = prepara([nuovo('a')]);
    servizio.rete = false;
    await stato.impostaRuolo('admin');
    expect(stato.leggi().ruolo).toBe('admin');
    expect(stato.leggi().inAttesa).toBeUndefined();
  });
});

describe('elenco e filtro', () => {
  it('carica le proposte dalla più recente; il filtro parte da «In attesa»', async () => {
    const { stato } = prepara([nuovo('a'), nuovo('bb'), nuovo('c', { stato: 'scartata' })]);
    await stato.carica();
    const s = stato.leggi();
    expect(s.filtro).toBe('in-attesa');
    expect(s.caricamento).toBe(false);
    expect(s.dati!.proposte.map((p) => p.id)).toEqual(['c', 'bb', 'a']);
    expect(s.inAttesa).toBe(2);
  });

  it('il filtro si cambia e chi è in ascolto lo viene a sapere', async () => {
    const { stato } = prepara([nuovo('a')]);
    const avviso = vi.fn();
    const smetti = stato.iscrivi(avviso);
    stato.scegliFiltro('decise');
    expect(stato.leggi().filtro).toBe('decise');
    expect(avviso).toHaveBeenCalledTimes(1);
    smetti();
    stato.scegliFiltro('in-attesa');
    expect(avviso).toHaveBeenCalledTimes(1);
  });

  it('se la lettura fallisce dice perché (in italiano) e con Riprova si recupera', async () => {
    const { stato, servizio } = prepara([nuovo('a')]);
    servizio.rete = false;
    await stato.carica();
    expect(stato.leggi()).toMatchObject({ caricamento: false, erroreLettura: 'Non riesco a collegarmi. Controlla la connessione e riprova.' });
    expect(stato.leggi().dati).toBeUndefined();
    servizio.rete = true;
    await stato.carica();
    expect(stato.leggi().erroreLettura).toBeUndefined();
    expect(stato.leggi().dati!.proposte).toHaveLength(1);
  });

  it('una lettura lenta arrivata dopo una più recente non scrive sopra', async () => {
    const risposte: ((d: DatiCoda) => void)[] = [];
    const base = prepara([nuovo('a')]);
    const lento: ServizioCoda = {
      ...base.servizio,
      leggi: () => new Promise<DatiCoda>((ok) => { risposte.push(ok); }),
      inAttesa: async () => 0, approva: async () => {}, scarta: async () => {}, confermaAttendibilita: async () => {},
      inserisci: async () => {}, perImport: () => base.servizio.perImport(),
    };
    const stato = new StatoCoda(lento);
    const prima = stato.carica();
    const seconda = stato.carica();
    const dati = await base.servizio.leggi();
    risposte[1]({ ...dati, proposte: [] });
    await seconda;
    risposte[0](dati);
    await prima;
    expect(stato.leggi().dati!.proposte).toEqual([]);
  });
});

describe('approva', () => {
  it('scrive nel catalogo, avvisa le altre schermate DOPO la scrittura e la proposta passa tra le decise', async () => {
    const { stato, servizio } = prepara([nuovo('a')]);
    const cambiAllaNotifica: number[] = [];
    const conNotifica = new StatoCoda(servizio, () => {
      cambiAllaNotifica.push(ricavaCambi(indiceDelCatalogo(servizio.catalogo), OGGI).filter((c) => c.persona?.cognome === 'Zeta').length);
    });
    await conNotifica.carica();
    await conNotifica.approva('a', 'Visto');
    // Quando parte `invalidaDati` il Cambio è già ricavabile: le schermate che rileggono lo trovano.
    expect(cambiAllaNotifica).toEqual([1]);
    const s = conNotifica.leggi();
    expect(s.dati!.proposte[0]).toMatchObject({ id: 'a', stato: 'approvata', nota: 'Visto' });
    expect(s.inAttesa).toBe(0);
    expect(s.occupate.size).toBe(0);
    expect(stato.leggi().dati).toBeUndefined();
  });

  it('un errore (ruolo occupato) si mostra sulla proposta, in italiano, e non cambia né il catalogo né le altre schermate', async () => {
    const { stato, servizio, dopoModifica } = prepara([nuovo('a', {}, { clubId: 'x', ruoloId: 'direttore-sportivo' })]);
    await stato.carica();
    const prima = structuredClone(servizio.catalogo);
    await stato.approva('a');
    expect(stato.leggi().errori).toEqual({ a: 'Il ruolo è già occupato: proponi prima l’uscita.' });
    expect(stato.leggi().occupate.size).toBe(0);
    expect(stato.leggi().dati!.proposte[0].stato).toBe('in-attesa');
    expect(servizio.catalogo).toEqual(prima);
    expect(dopoModifica).not.toHaveBeenCalled();
  });

  it('un nuovo tentativo toglie l’errore di prima', async () => {
    const { stato, servizio } = prepara([nuovo('a', {}, { clubId: 'x', ruoloId: 'direttore-sportivo' })]);
    await stato.carica();
    await stato.approva('a');
    expect(stato.leggi().errori.a).toBeDefined();
    servizio.catalogo = { ...servizio.catalogo, incarichi: [] };
    await stato.approva('a');
    expect(stato.leggi().errori.a).toBeUndefined();
    expect(stato.leggi().dati!.proposte[0].stato).toBe('approvata');
  });

  it('«già decisa» (qualcuno è arrivato prima) dà la frase giusta e aggiorna l’elenco', async () => {
    const { stato, servizio } = prepara([nuovo('a')]);
    await stato.carica();
    await servizio.scarta('a'); // un altro Admin, nel frattempo
    await stato.approva('a');
    expect(stato.leggi().errori.a).toBe('Questa proposta è già stata decisa.');
    expect(stato.leggi().dati!.proposte[0].stato).toBe('scartata');
  });

  it('«Da verificare»: non si approva finché l’Admin non sceglie l’attendibilità', async () => {
    const { stato, servizio } = prepara([nuovo('a', { attendibilita: 'da-verificare' })]);
    await stato.carica();
    await stato.approva('a');
    expect(stato.leggi().errori.a).toMatch(/scegli l’attendibilità/);
    await stato.confermaAttendibilita('a', 'fonti-discordanti');
    expect(stato.leggi().dati!.proposte[0].attendibilita).toBe('fonti-discordanti');
    await stato.approva('a');
    expect(servizio.catalogo.incarichi.at(-1)!.attendibilita).toBe('fonti-discordanti');
  });

  it('due tocchi di fila sullo stesso tasto fanno una sola richiesta', async () => {
    const { stato, servizio } = prepara([nuovo('a')]);
    await stato.carica();
    const una = stato.approva('a');
    const due = stato.approva('a');
    expect(stato.leggi().occupate.has('a')).toBe(true);
    await Promise.all([una, due]);
    expect(servizio.chiamate.filter((c) => c.startsWith('approva'))).toHaveLength(1);
  });
});

describe('scarta', () => {
  it('con nota facoltativa: la proposta passa tra le decise e il catalogo non cambia (nessun avviso alle altre schermate)', async () => {
    const { stato, servizio, dopoModifica } = prepara([nuovo('a')]);
    await stato.carica();
    const prima = structuredClone(servizio.catalogo);
    await stato.scarta('a', 'Doppione');
    expect(stato.leggi().dati!.proposte[0]).toMatchObject({ stato: 'scartata', nota: 'Doppione' });
    expect(stato.leggi().inAttesa).toBe(0);
    expect(servizio.catalogo).toEqual(prima);
    expect(dopoModifica).not.toHaveBeenCalled();
  });

  it('senza rete: errore in italiano sulla proposta, che resta in attesa', async () => {
    const { stato, servizio } = prepara([nuovo('a')]);
    await stato.carica();
    servizio.rete = false;
    await stato.scarta('a');
    expect(stato.leggi().errori.a).toBe('Non riesco a collegarmi. Controlla la connessione e riprova.');
    servizio.rete = true;
    expect(stato.leggi().dati!.proposte[0].stato).toBe('in-attesa');
  });
});
