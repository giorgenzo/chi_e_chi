import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { HashRouter } from 'react-router-dom';
import { App } from '../App';
import { CodaSupabase, type ClienteCoda } from '../coda/codaSupabase';
import { CodaProvider } from '../coda/contesto';
import { DataProvider, invalidaDati } from '../data/dati';
import type { DataService } from '../data/DataService';
import { creaServizioSupabase } from '../data/supabase/scegliServizio';
import { SupabaseDataService } from '../data/supabase/SupabaseDataService';
import { Accesso } from './Accesso';
import { Attiva2FA } from './Attiva2FA';
import { AccountContext, ruoloDaRighe, type DatiAccount } from './contestoAccount';
import { Sessione, type Stato } from './sessione';
import { SchermataMessaggio } from './StatoProblemaDati';
import type { ClienteSupabase } from './tipi';
import { Verifica2FA } from './Verifica2FA';

/**
 * Con le variabili di Supabase l'app si apre solo dopo l'accesso: email e password, poi il codice dell'app di
 * autenticazione. Il client è uno solo e lo usano sia l'accesso sia il servizio dati.
 */
export function AppProtetta({ apriClient }: { apriClient: () => Promise<ClienteSupabase> }) {
  const [tentativo, setTentativo] = useState(0);
  const [sessione, setSessione] = useState<Sessione>();
  const [client, setClient] = useState<ClienteSupabase>();
  const [fallita, setFallita] = useState(false);

  useEffect(() => {
    let vivo = true;
    let corrente: Sessione | undefined;
    setFallita(false);
    apriClient().then((c) => {
      if (!vivo) return;
      corrente = new Sessione(c, {
        creaServizio: () => creaServizioSupabase(() => Promise.resolve(c)),
        alCambioServizio: invalidaDati,
      });
      setClient(c);
      setSessione(corrente);
      void corrente.avvia();
    }, () => { if (vivo) setFallita(true); });
    return () => { vivo = false; corrente?.ferma(); };
  }, [apriClient, tentativo]);

  if (fallita) {
    return <SchermataMessaggio titolo="Non riesco ad aprire l’app" testo="Controlla la connessione e riprova."
      onRiprova={() => setTentativo((t) => t + 1)} />;
  }
  if (!sessione || !client) return <main className="schermata" aria-busy="true" />;
  return <Cancello sessione={sessione} client={client} />;
}

function Cancello({ sessione, client }: { sessione: Sessione; client: ClienteSupabase }) {
  const { fase, servizio }: Stato = useSyncExternalStore(sessione.iscrivi, sessione.leggi);
  const esci = () => { void sessione.esci(); };

  const utenteId = fase.tipo === 'pronto' ? fase.utente.id : undefined;
  const email = fase.tipo === 'pronto' ? fase.utente.email : '';
  const account = useMemo<DatiAccount | null>(() => utenteId === undefined ? null : {
    email,
    esci: () => { void sessione.esci(); },
    leggiRuolo: async () => {
      const { data } = await client.from('membri').select('ruolo, stato').eq('utente_id', utenteId);
      return ruoloDaRighe(data);
    },
  }, [sessione, client, utenteId, email]);

  switch (fase.tipo) {
    case 'avvio':
      return <main className="schermata" aria-busy="true" />;
    case 'accesso':
      return <Accesso onAccedi={(e, p) => sessione.accedi(e, p)} />;
    case 'attiva-2fa':
      return <Attiva2FA onPrepara={() => sessione.preparaAttivazione()}
        onConferma={(id, codice) => sessione.confermaAttivazione(id, codice)} onEsci={esci} />;
    case 'verifica-2fa':
      return <Verifica2FA onVerifica={(codice) => sessione.verifica(codice)} onEsci={esci} />;
    case 'errore':
      return <SchermataMessaggio titolo="Non riesco a collegarmi" testo="Controlla la connessione e riprova."
        onRiprova={() => { void sessione.ricalcola(); }} onEsci={esci} />;
    case 'pronto':
      // L'app e il servizio dati esistono solo qui, a `aal2`.
      return servizio && (
        <DataProvider service={servizio} onEsci={esci}>
          <AccountContext.Provider value={account}>
            <CodaCheRicarica client={client} dati={servizio}>
              <HashRouter><App /></HashRouter>
            </CodaCheRicarica>
          </AccountContext.Provider>
        </DataProvider>
      );
  }
}

/**
 * La coda su Supabase, sul client dell'accesso. Dopo un'approvazione riuscita il servizio dati scarta ciò che ha
 * letto, *prima* che la coda chiami `invalidaDati`: così le schermate rileggono dal database. Lo scarto non ricarica.
 */
function CodaCheRicarica({ client, dati, children }: { client: unknown; dati: DataService; children: ReactNode }) {
  const coda = useMemo(() => {
    // Il client della libreria ha tipi molto più larghi di ciò che la coda usa (come in data/supabase/client.ts).
    const servizio = new CodaSupabase(client as ClienteCoda);
    const approva = servizio.approva.bind(servizio);
    servizio.approva = async (id, nota) => {
      await approva(id, nota);
      if (dati instanceof SupabaseDataService) dati.ricarica();
    };
    return servizio;
  }, [client, dati]);
  return <CodaProvider servizio={coda}>{children}</CodaProvider>;
}
