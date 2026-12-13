import { Navigate, Route, Routes } from 'react-router-dom';
import { BarraNavigazione } from './components/BarraNavigazione';
import { PannelloFonteHost } from './components/PannelloFonte';
import { ToastProvider } from './components/Toast';
import { Confronto } from './screens/Confronto';
import { Esplora } from './screens/Esplora';
import { Novita } from './screens/Novita';
import { Profilo } from './screens/Profilo';
import { Rete } from './screens/Rete';
import { SchedaClub } from './screens/SchedaClub';

/**
 * Rotte (HashRouter). La barra in basso (Esplora · Novità) si vede solo nelle due sezioni.
 */
export function App() {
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BarraNavigazione />
      <PannelloFonteHost />
    </ToastProvider>
  );
}
