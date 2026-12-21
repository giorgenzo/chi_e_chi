import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './App';
import { DataProvider } from './data/dati';
import { scegliServizio } from './data/supabase/scegliServizio';
import { installaGuardiaIndietro } from './lib/navigazione';
import './styles/global.css';

// Senza le variabili di Supabase (.env.local) l'app è la demo: i dati arrivano dai file JSON.
const service = scegliServizio({
  url: import.meta.env.VITE_SUPABASE_URL,
  chiave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
});
installaGuardiaIndietro();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProvider service={service}>
      <HashRouter>
        <App />
      </HashRouter>
    </DataProvider>
  </StrictMode>,
);
