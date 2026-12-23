import type { ClienteSupabase } from '../../auth/tipi';
import type { DataService } from '../DataService';
import { DemoDataService } from '../DemoDataService';
import type { ClientLettura } from './lettura';
import { SupabaseDataService } from './SupabaseDataService';

export interface Configurazione {
  url?: string;
  chiave?: string;
}

const apriSupabase = async (url: string, chiave: string): Promise<ClienteSupabase> =>
  (await import('./client')).creaClient(url, chiave);

/** Come parte l'app: la demo, oppure Supabase dietro l'accesso. */
export type Avvio<C extends ClientLettura = ClienteSupabase> =
  | { modo: 'demo'; servizio: DataService }
  | { modo: 'supabase'; client: () => Promise<C> };

/**
 * Con URL e chiave l'app si apre solo dopo l'accesso, e i dati arrivano da Supabase; se ne manca uno è la demo,
 * identica a prima. Il client si apre alla prima richiesta ed è sempre lo stesso, anche dopo uscita e nuovo accesso.
 */
export function scegliAvvio<C extends ClientLettura = ClienteSupabase>(
  { url, chiave }: Configurazione,
  apri: (url: string, chiave: string) => Promise<C> = apriSupabase as unknown as (u: string, k: string) => Promise<C>,
): Avvio<C> {
  const u = url?.trim();
  const k = chiave?.trim();
  if (!u || !k) return { modo: 'demo', servizio: new DemoDataService() };
  let aperto: Promise<C> | undefined;
  return {
    modo: 'supabase',
    client: () => {
      aperto ??= apri(u, k).catch((errore: unknown) => {
        aperto = undefined; // un'apertura fallita (rete) si ritenta
        throw errore;
      });
      return aperto;
    },
  };
}

/** Un servizio dati nuovo sul client condiviso: ogni utente ha il suo, senza dati rimasti da un altro. */
export function creaServizioSupabase(client: () => Promise<ClientLettura>): DataService {
  return new SupabaseDataService(client);
}

/** Senza accesso: la demo, oppure Supabase letto direttamente (serve solo ai test e a chi prova a mano). */
export function scegliServizio(configurazione: Configurazione, apri?: (url: string, chiave: string) => Promise<ClientLettura>): DataService {
  const avvio = scegliAvvio<ClientLettura>(configurazione, apri);
  return avvio.modo === 'demo' ? avvio.servizio : creaServizioSupabase(avvio.client);
}
