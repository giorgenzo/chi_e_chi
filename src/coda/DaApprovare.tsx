// La schermata «Da approvare» (rotta /da-approvare): solo per gli Admin. Un Collaboratore che apre l'indirizzo a mano
// vede «Non hai accesso» e la coda non viene nemmeno chiesta.
import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ROTTA_IMPORTA, type StatoImporta } from '../importazione/rotta';
import { useIndietro } from '../lib/navigazione';
import { ROTTA_AGGIUNGI, type StatoAggiungi } from '../manuale/rotta';
import { useCoda } from './contesto';
import { VistaCoda, VistaNonAbilitato } from './VistaCoda';

export const ROTTA_DA_APPROVARE = '/da-approvare';

export function DaApprovare() {
  const c = useCoda();
  const indietro = useIndietro();
  const navigate = useNavigate();
  const coda = c?.coda;
  const ruolo = c?.stato.ruolo;

  useEffect(() => {
    if (ruolo === 'admin') void coda?.carica();
  }, [coda, ruolo]);

  if (!c) return <Navigate to="/" replace />;
  // Finché non si sa il ruolo non si mostra niente (né la coda né il rifiuto).
  if (ruolo === undefined) return <main className="schermata" aria-busy="true" />;
  if (ruolo !== 'admin') return <VistaNonAbilitato onIndietro={indietro} />;
  return (
    <VistaCoda stato={c.stato} onIndietro={indietro}
      onAggiungi={() => navigate(ROTTA_AGGIUNGI, { state: { daCoda: true } satisfies StatoAggiungi })}
      onImporta={() => navigate(ROTTA_IMPORTA, { state: { daCoda: true } satisfies StatoImporta })}
      onFiltro={(f) => c.coda.scegliFiltro(f)} onRiprova={() => { void c.coda.carica(); }}
      onApprova={(id, nota) => { void c.coda.approva(id, nota); }}
      onScarta={(id, nota) => { void c.coda.scarta(id, nota); }}
      onConferma={(id, a) => { void c.coda.confermaAttendibilita(id, a); }} />
  );
}
