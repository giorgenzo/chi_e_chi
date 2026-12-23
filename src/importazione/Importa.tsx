// La schermata «Importa da file» (rotta /importa): solo per gli Admin. Un Collaboratore che apre l'indirizzo a mano
// vede «Non hai accesso» e non si legge niente.
import { useState, useSyncExternalStore } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useCoda } from '../coda/contesto';
import { ROTTA_DA_APPROVARE } from '../coda/DaApprovare';
import type { StatoCoda } from '../coda/StatoCoda';
import { VistaNonAbilitato } from '../coda/VistaCoda';
import { useIndietro } from '../lib/navigazione';
import type { StatoImporta } from './rotta';
import { StatoImporto } from './StatoImporto';
import { VistaImporta } from './VistaImporta';

export function Importa() {
  const c = useCoda();
  const indietro = useIndietro();

  if (!c) return <Navigate to="/" replace />;
  // Finché non si sa il ruolo non si mostra niente.
  if (c.stato.ruolo === undefined) return <main className="schermata" aria-busy="true" />;
  if (c.stato.ruolo !== 'admin') return <VistaNonAbilitato onIndietro={indietro} />;
  return <SchermataImporta coda={c.coda} onIndietro={indietro} />;
}

function SchermataImporta({ coda, onIndietro }: { coda: StatoCoda; onIndietro: () => void }) {
  const [importo] = useState(() => new StatoImporto(coda.servizio, () => { void coda.dopoImport(); }));
  const fase = useSyncExternalStore(importo.iscrivi, importo.leggi, importo.leggi);
  const navigate = useNavigate();
  const daCoda = (useLocation().state as StatoImporta | null)?.daCoda;

  return (
    <VistaImporta fase={fase} onIndietro={onIndietro}
      onFile={(file) => { void importo.scegli(file); }}
      onConferma={() => { void importo.conferma(); }}
      onRiprova={() => { void importo.riprova(); }}
      onAnnulla={() => importo.annulla()}
      onCoda={() => { if (daCoda) onIndietro(); else navigate(ROTTA_DA_APPROVARE, { replace: true }); }} />
  );
}
