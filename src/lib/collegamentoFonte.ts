/** Cosa mostrare nel pannello Fonte per l'indirizzo di una Fonte. */
export type CollegamentoFonte =
  | { tipo: 'apribile'; url: string }
  /** Indirizzo inventato (dati demo): non si apre. */
  | { tipo: 'finto' }
  /** Non è un indirizzo web http(s): nessun link. */
  | { tipo: 'nessuno' };

/** Domini riservati agli esempi (RFC 2606 e 6761): non esistono. */
const DOMINIO_FINTO = /(^|\.)(example|test|invalid|localhost)$|(^|\.)example\.(com|net|org)$/i;

export function collegamentoFonte(indirizzo: string): CollegamentoFonte {
  const testo = indirizzo.trim();
  const web = /^https?:\/\//i.test(testo);
  let url: URL;
  try {
    url = new URL(web ? testo : `https://${testo}`);
  } catch {
    return { tipo: 'nessuno' };
  }
  if (DOMINIO_FINTO.test(url.hostname)) return { tipo: 'finto' };
  // Con nome utente o password nell'indirizzo non si apre.
  if (!web || url.username || url.password) return { tipo: 'nessuno' };
  return { tipo: 'apribile', url: url.href };
}
