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
  return new DemoDataService({
    ...d, incarichi: soloData(d.incarichi), vacanti: soloData(d.vacanti), carriere: soloData(d.carriere),
  });
}

async function risposte(s: DataService) {
  const d = caricaDatiDemo();
  const persone = d.persone.filter((_, i) => i % 25 === 0).map((p) => p.id);
  return {
    paesi: await s.paesi(),
    competizioni: await s.competizioni('it'),
    classifiche: await Promise.all([s.classifica('serie-a'), s.classifica('serie-d', 'A'), s.classifica('super-league')]),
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
    expect((await s.paesi()).map((p) => p.id)).toEqual(['it', 'ch']);
  });
});
