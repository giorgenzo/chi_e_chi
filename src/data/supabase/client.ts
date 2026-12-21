// L'unico file che importa la libreria di Supabase: si carica solo quando le variabili ci sono,
// così la demo non la scarica.
import { createClient } from '@supabase/supabase-js';
import type { ClientLettura } from './lettura';

/** `chiave` è la chiave «publishable»: la chiave di servizio non va mai nel client. */
export function creaClient(url: string, chiave: string, opzioni: { fetch?: typeof fetch } = {}): ClientLettura {
  const client = createClient(url, chiave, opzioni.fetch ? { global: { fetch: opzioni.fetch } } : undefined);
  // I tipi generici della libreria sono molto più larghi di ciò che serve: la forma la prova client.test.ts.
  return client as unknown as ClientLettura;
}
