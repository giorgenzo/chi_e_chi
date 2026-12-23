import { Navigate, Route, Routes } from 'react-router-dom';
import { Account } from './auth/Account';
import { useAccount } from './auth/contestoAccount';
import { IngressoAccount, ROTTA_ACCOUNT } from './auth/IngressoAccount';
import { DaApprovare, ROTTA_DA_APPROVARE } from './coda/DaApprovare';
import { IngressoDaApprovare } from './coda/IngressoDaApprovare';
import { BarraNavigazione } from './components/BarraNavigazione';
import { PannelloFonteHost } from './components/PannelloFonte';
import { ToastProvider } from './components/Toast';
import { Importa } from './importazione/Importa';
import { ROTTA_IMPORTA } from './importazione/rotta';
import { Aggiungi } from './manuale/Aggiungi';
import { ROTTA_AGGIUNGI } from './manuale/rotta';
import { Confronto } from './screens/Confronto';
import { Esplora } from './screens/Esplora';
import { Novita } from './screens/Novita';
import { Profilo } from './screens/Profilo';
import { Rete } from './screens/Rete';
import { SchedaClub } from './screens/SchedaClub';

/**
 * Rotte (HashRouter). La barra in basso (Esplora · Novità) si vede solo nelle due sezioni.
 * L'Account e la coda «Da approvare» (rotta e punto d'ingresso) ci sono solo con l'accesso, cioè in modalità Supabase;
 * la coda la vede solo un Admin (l'ingresso non c'è per un Collaboratore, la rotta dice «Non hai accesso»).
 * Lo stesso per l'import da file e l'inserimento a mano, che scrivono solo in coda.
 */
export function App() {
  const conAccesso = useAccount() !== null;
  return (
    <ToastProvider>
      <div className="copri-notch fisso" aria-hidden="true" />
      <Routes>
        <Route path="/" element={<Esplora />} />
        <Route path="/club/:id" element={<SchedaClub />} />
        <Route path="/novita" element={<Novita />} />
        <Route path="/persona/:id" element={<Profilo />} />
        <Route path="/persona/:id/rete" element={<Rete />} />
        <Route path="/confronto/:id/:altra?" element={<Confronto />} />
        {conAccesso && <Route path={ROTTA_ACCOUNT} element={<Account />} />}
        {conAccesso && <Route path={ROTTA_DA_APPROVARE} element={<DaApprovare />} />}
        {conAccesso && <Route path={ROTTA_IMPORTA} element={<Importa />} />}
        {conAccesso && <Route path={ROTTA_AGGIUNGI} element={<Aggiungi />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BarraNavigazione />
      {conAccesso && <IngressoAccount />}
      {conAccesso && <IngressoDaApprovare />}
      <PannelloFonteHost />
    </ToastProvider>
  );
}
