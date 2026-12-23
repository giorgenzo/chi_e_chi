// L'unico file che importa la libreria di Supabase: si carica solo quando le variabili ci sono,
// così la demo non la scarica.
import { createClient } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../../auth/tipi';

/**
 * `chiave` è la chiave «publishable»: la chiave di servizio non va mai nel client.
 * Il client è uno solo: lo usano sia l'accesso sia il servizio dati, e la sessione la salva la libreria.
 */
export function creaClient(url: string, chiave: string, opzioni: { fetch?: typeof fetch } = {}): ClienteSupabase {
  const client = createClient(url, chiave, {
    // Niente accessi da link: gli indirizzi dell'app usano il `#` per le rotte (HashRouter).
    auth: { detectSessionInUrl: false },
    ...(opzioni.fetch ? { global: { fetch: opzioni.fetch } } : {}),
  });
  // I tipi generici della libreria sono molto più larghi di ciò che serve: la forma la prova client.test.ts.
  return client as unknown as ClienteSupabase;
}
