// La batteria di `DemoDataService.test.ts` gira anche su questo servizio. Qui: le stesse risposte sui
// dati interi, e il comportamento proprio (una sola lettura, errori, nuovo tentativo).
import { describe, expect, it } from 'vitest';
import { caricaDatiDemo } from '../caricaDemo';
import { DemoDataService } from '../DemoDataService';
import type { DataService } from '../DataService';
import { clientFinto } from './clientFinto';
import { CHIAVI } from './righe';
import { righeDaiJson } from './righeDiProva';
import { SupabaseDataService } from './SupabaseDataService';

const righe = righeDaiJson();

/** La demo alla data di riferimento, con le date di verifica senza ora come nel database. */
function demo() {
  const d = caricaDatiDemo(new Date(`${righe.organizzazioni[0].data_riferimento}T12:00:00Z`));
  const soloData = <T extends { verificatoIl: string }>(v: T[]) =>
    v.map((x) => ({ ...x, verificatoIl: x.verificatoIl.slice(0, 10) }));
  // «Oggi» è quello scritto nell'organizzazione, non la data delle classifiche (più recenti).
  return new DemoDataService({
    ...d, incarichi: soloData(d.incarichi), vacanti: soloData(d.vacanti), carriere: soloData(d.carriere),
  }, () => righe.organizzazioni[0].data_riferimento!);
}

async function risposte(s: DataService) {
  const d = caricaDatiDemo();
  const persone = d.persone.filter((_, i) => i % 25 === 0).map((p) => p.id);
  return {
    paesi: await s.paesi(),
    competizioni: await s.competizioni('it'),
    classifiche: await Promise.all([
      s.classifica('serie-a'), s.classifica('serie-b'), s.classifica('serie-c', 'A'), s.classifica('serie-c', 'B'),
      s.classifica('serie-d', 'A'), s.classifica('serie-d', 'I'), s.classifica('super-league'),
    ]),
    clubDeiGironi: await Promise.all([
      s.clubDelGirone('serie-a'), s.clubDelGirone('serie-c', 'B'), s.clubDelGirone('serie-d', 'C'),
      s.clubDelGirone('serie-d', 'F'), s.clubDelGirone('serie-d'), s.clubDelGirone('non-esiste'),
    ]),
    schede: await Promise.all(d.partecipazioni.map((p) => s.schedaClub(p.clubId))),
    dataRiferimento: await s.dataRiferimento(),
    novita: await s.novita(),
    riepilogo: await s.riepilogoSettimana(),
    opzioni: await s.opzioniNovita({ paeseId: 'it' }),
    ricerca: await s.cercaPersone(d.persone[0].cognome),
    profili: await Promise.all(persone.map((id) => s.profilo(id))),
    grafi: await Promise.all(persone.slice(0, 5).map((id) => s.grafoRete(id))),
    reti: await Promise.all(persone.map((id) => s.rete(id))),
    confronti: await Promise.all(persone.slice(1).map((id) => s.confronto(persone[0], id))),
    fonti: await Promise.all(d.incarichi.slice(0, 20).map((i) => s.fonte({ tipo: 'incarico', id: i.id }))),
  };
}

describe('servizio dati su Supabase', () => {
  it('sui dati interi risponde come la demo', async () => {
    const supabase = new SupabaseDataService(() => clientFinto(righe));
    expect(await risposte(supabase)).toEqual(await risposte(demo()));
  });

  it('legge il database una volta sola, anche con più richieste insieme', async () => {
    const client = clientFinto(righe);
    const s = new SupabaseDataService(() => client);
    await Promise.all([s.paesi(), s.novita(), s.schedaClub('lugano')]);
    await s.paesi();
    // Una pagina per tabella, due per gli incarichi.
    expect(client.richieste).toHaveLength(Object.keys(CHIAVI).length + 1);
  });

  it('se la lettura fallisce non dà dati, e alla richiesta dopo riprova', async () => {
    let guasto = true;
    const client = clientFinto(righe, {
      errore: (t) => (guasto && t === 'periodi_calciatore' ? { message: 'TypeError: fetch failed' } : undefined),
    });
    const s = new SupabaseDataService(() => client);
    await expect(s.paesi()).rejects.toThrow('Lettura fallita (periodi_calciatore)');
    guasto = false;
    expect((await s.paesi()).map((p) => p.id)).toEqual(['it', 'ch', 'de', 'en', 'es', 'fr', 'nl', 'be', 'pt', 'at']);
  });

  /** Il database finto con un incarico che si può aggiungere dopo, come fa un'approvazione. */
  function catalogoCheCambia(opzioni?: Parameters<typeof clientFinto>[1]) {
    const tabelle = structuredClone(righe);
    const client = clientFinto(tabelle, opzioni);
    const approva = () => {
      const modello = tabelle.incarichi.find((i) => i.fine === null)!;
      tabelle.incarichi.push({
        ...modello, id: 'incarico-approvato', inizio: tabelle.organizzazioni[0].data_riferimento, alla: null,
      });
    };
    return { client, approva };
  }

  const approvato = async (s: DataService) => (await s.novita()).some((c) => c.rif.id === 'incarico-approvato');

  it('dopo `ricarica()` Novità mostra il cambio; senza, restano i dati letti', async () => {
    const { client, approva } = catalogoCheCambia();
    const s = new SupabaseDataService(() => client);
    expect(await approvato(s)).toBe(false);
    approva();
    expect(await approvato(s)).toBe(false);
    s.ricarica();
    expect(await approvato(s)).toBe(true);
  });

  /** Ferma la prima apertura del client: la lettura resta in corso finché il test non la libera. */
  function primaLetturaFerma(client: ReturnType<typeof clientFinto>) {
    let libera!: (errore?: Error) => void;
    const ferma = new Promise<typeof client>((ok, no) => { libera = (e) => (e ? no(e) : ok(client)); });
    let aperture = 0;
    const apri = () => (aperture++ === 0 ? ferma : client);
    return { apri, libera: (e?: Error) => libera(e), aperture: () => aperture };
  }

  it('una lettura partita prima di `ricarica()` non sovrascrive i dati nuovi', async () => {
    const vecchio = catalogoCheCambia();
    const nuovo = catalogoCheCambia();
    nuovo.approva();
    const prima = primaLetturaFerma(vecchio.client);
    let aperture = 0;
    const s = new SupabaseDataService(() => (aperture++ === 0 ? prima.apri() : nuovo.client));
    const inCorso = approvato(s);
    s.ricarica();
    expect(await approvato(s)).toBe(true);
    prima.libera();
    expect(await inCorso).toBe(false); // chi aveva chiesto prima riceve i dati di prima
    expect(await approvato(s)).toBe(true);
    expect(aperture).toBe(2);
  });

  it('una lettura superata che fallisce non butta via quella nuova', async () => {
    const { client } = catalogoCheCambia();
    const prima = primaLetturaFerma(client);
    const s = new SupabaseDataService(prima.apri);
    const inCorso = s.paesi();
    s.ricarica();
    await s.paesi();
    prima.libera(new Error('rete caduta'));
    await expect(inCorso).rejects.toThrow('rete caduta');
    await s.paesi();
    expect(prima.aperture()).toBe(2);
  });

  describe('data di riferimento di Novità (ADR 0004)', () => {
    /** Le 00:30 del 23 dicembre in Italia, quando in UTC è ancora il 22. */
    const adesso = () => new Date('2026-12-22T23:30:00Z');

    /** Un arrivo per ciascuna data, sul database finto. */
    function conArrivi(dataRiferimento: string | null) {
      const tabelle = structuredClone(righe);
      tabelle.organizzazioni[0].data_riferimento = dataRiferimento;
      const modello = tabelle.incarichi.find((i) => i.fine === null)!;
      for (const [id, inizio] of [['ieri', '2026-12-22'], ['oggi', '2026-12-23'], ['domani', '2026-12-24']]) {
        tabelle.incarichi.push({ ...modello, id: `arrivo-${id}`, inizio, dalla: '2026-27', alla: null });
      }
      return new SupabaseDataService(() => clientFinto(tabelle), adesso);
    }

    const arrivi = async (s: DataService) =>
      (await s.novita()).map((c) => c.rif.id).filter((id) => id.startsWith('arrivo-')).sort();

    it('se è vuota è la data di oggi in Italia: ieri e oggi compaiono, domani no', async () => {
      const s = conArrivi(null);
      expect(await s.dataRiferimento()).toBe('2026-12-23');
      expect(await arrivi(s)).toEqual(['arrivo-ieri', 'arrivo-oggi']);
      expect(await s.riepilogoSettimana()).toMatchObject({ dal: '2026-12-17', al: '2026-12-23' });
    });

    it('se è valorizzata vale quella, anche se oggi è più avanti', async () => {
      const s = conArrivi('2026-12-22');
      expect(await s.dataRiferimento()).toBe('2026-12-22');
      expect(await arrivi(s)).toEqual(['arrivo-ieri']);
      expect(await s.riepilogoSettimana()).toMatchObject({ al: '2026-12-22' });
    });

    it('con l’app aperta oltre la mezzanotte «oggi» avanza senza rileggere il database', async () => {
      const tabelle = structuredClone(righe);
      tabelle.organizzazioni[0].data_riferimento = null;
      let ora = new Date('2026-12-23T12:00:00Z');
      const s = new SupabaseDataService(() => clientFinto(tabelle), () => ora);
      expect(await s.dataRiferimento()).toBe('2026-12-23');
      ora = new Date('2026-12-24T12:00:00Z');
      expect(await s.dataRiferimento()).toBe('2026-12-24');
    });
  });
});
