import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './App';
import { AppProtetta } from './auth/AppProtetta';
import { DataProvider } from './data/dati';
import { scegliAvvio } from './data/supabase/scegliServizio';
import { installaGuardiaIndietro } from './lib/navigazione';
import './styles/global.css';

// Senza le variabili di Supabase (.env.local) l'app è la demo: i dati arrivano dai file JSON, senza accesso.
// Con le variabili l'app si apre solo dopo l'accesso (email, password e codice dell'app di autenticazione).
const avvio = scegliAvvio({
  url: import.meta.env.VITE_SUPABASE_URL,
  chiave: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
});
installaGuardiaIndietro();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {avvio.modo === 'demo' ? (
      <DataProvider service={avvio.servizio}>
        <HashRouter>
          <App />
        </HashRouter>
      </DataProvider>
    ) : (
      <AppProtetta apriClient={avvio.client} />
    )}
  </StrictMode>,
);
