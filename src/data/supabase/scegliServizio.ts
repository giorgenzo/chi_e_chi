import type { DataService } from '../DataService';
import { DemoDataService } from '../DemoDataService';
import type { ClientLettura } from './lettura';
import { SupabaseDataService } from './SupabaseDataService';

export interface Configurazione {
  url?: string;
  chiave?: string;
}

const apriSupabase = async (url: string, chiave: string): Promise<ClientLettura> =>
  (await import('./client')).creaClient(url, chiave);

/** Con URL e chiave si leggono i dati da Supabase; se ne manca uno, l'app è la demo. */
export function scegliServizio({ url, chiave }: Configurazione, apri = apriSupabase): DataService {
  const u = url?.trim();
  const k = chiave?.trim();
  if (!u || !k) return new DemoDataService();
  return new SupabaseDataService(() => apri(u, k));
}
