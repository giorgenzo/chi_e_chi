// «Oggi» per i dati di Supabase (ADR 0004): la data fissata sull'organizzazione, se c'è, altrimenti il giorno
// corrente in Italia. La demo non passa di qui: tiene la data dei suoi dati.
import type { DataIso } from '../../domain/types';
import type { RigheTabelle } from './righe';

const IN_ITALIA = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function dataRiferimentoDi(
  organizzazione: Pick<RigheTabelle['organizzazioni'], 'data_riferimento'>, adesso: Date,
): DataIso {
  if (organizzazione.data_riferimento) return organizzazione.data_riferimento;
  const parti = Object.fromEntries(IN_ITALIA.formatToParts(adesso).map((p) => [p.type, p.value]));
  return `${parti.year}-${parti.month}-${parti.day}`;
}
