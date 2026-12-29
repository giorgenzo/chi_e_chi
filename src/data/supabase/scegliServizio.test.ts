import { describe, expect, it, vi } from 'vitest';
import { DemoDataService } from '../DemoDataService';
import { clientFinto } from './clientFinto';
import { righeDaiJson } from './righeDiProva';
import { scegliServizio } from './scegliServizio';
import { SupabaseDataService } from './SupabaseDataService';

const url = 'https://progetto.example.test';
const chiave = 'sb_publishable_finta';

describe('scelta del servizio all’avvio', () => {
  it('senza variabili, o con una sola, è la demo', () => {
    const apri = vi.fn();
    for (const c of [{}, { url }, { chiave }, { url: '', chiave: '' }, { url: '  ', chiave }]) {
      expect(scegliServizio(c, apri), JSON.stringify(c)).toBeInstanceOf(DemoDataService);
    }
    expect(apri).not.toHaveBeenCalled();
  });

  it('con URL e chiave è Supabase, e il client si apre solo alla prima richiesta', async () => {
    const apri = vi.fn(async () => clientFinto(righeDaiJson()));
    const servizio = scegliServizio({ url, chiave }, apri);
    expect(servizio).toBeInstanceOf(SupabaseDataService);
    expect(apri).not.toHaveBeenCalled();
    expect((await servizio.paesi()).map((p) => p.id)).toEqual(['it', 'ch', 'de', 'en', 'es', 'fr', 'nl', 'be', 'pt', 'at']);
    expect(apri).toHaveBeenCalledExactlyOnceWith(url, chiave);
  });
});
