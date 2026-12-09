import { Navigate, Route, Routes } from 'react-router-dom';
import { PannelloFonteHost } from './components/PannelloFonte';
import { ToastProvider } from './components/Toast';
import { Esplora } from './screens/Esplora';
import { SchedaClub } from './screens/SchedaClub';

/**
 * Rotte della V1 (HashRouter): Esplora "/" e Scheda club "/club/:id".
 * Nessuna barra in basso in V1: arriverà quando le sezioni saranno almeno due.
 */
export function App() {
  return (
    <ToastProvider>
      <div className="copri-notch fisso" aria-hidden="true" />
      <Routes>
        <Route path="/" element={<Esplora />} />
        <Route path="/club/:id" element={<SchedaClub />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <PannelloFonteHost />
    </ToastProvider>
  );
}
