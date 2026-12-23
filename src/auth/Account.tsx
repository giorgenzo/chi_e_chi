import { useEffect, useState } from 'react';
import { IconaIndietro } from '../components/Icone';
import { useIndietro } from '../lib/navigazione';
import './auth.css';
import { ETICHETTA_RUOLO, useAccount, type RuoloMembro } from './contestoAccount';

export const TESTO_SESSIONE_UNICA = 'Sessione unica: si attiva con il piano a pagamento, non ancora attiva.';

/** Il disegno, senza accesso ai dati: email, ruolo, Esci e la riga sulla sessione unica. */
export function VistaAccount({ email, ruolo, onEsci, onIndietro }: {
  email: string; ruolo?: RuoloMembro; onEsci: () => void; onIndietro: () => void;
}) {
  return (
    <main className="schermata auth account">
      <header className="testata">
        <button type="button" className="tasto-icona" aria-label="Indietro" onClick={onIndietro}><IconaIndietro /></button>
        <h1 className="titolo">Account</h1>
      </header>
      <dl className="account-dati">
        <div><dt>Email</dt><dd>{email}</dd></div>
        {ruolo && <div><dt>Ruolo</dt><dd>{ETICHETTA_RUOLO[ruolo]}</dd></div>}
      </dl>
      <button type="button" className="tasto-contorno tocco" onClick={onEsci}>Esci</button>
      <p className="meta">{TESTO_SESSIONE_UNICA}</p>
    </main>
  );
}

export function Account() {
  const account = useAccount();
  const indietro = useIndietro();
  const [ruolo, setRuolo] = useState<RuoloMembro>();
  const leggiRuolo = account?.leggiRuolo;

  useEffect(() => {
    let vivo = true;
    void leggiRuolo?.().then((r) => { if (vivo) setRuolo(r); }, () => {});
    return () => { vivo = false; };
  }, [leggiRuolo]);

  if (!account) return null;
  return <VistaAccount email={account.email} ruolo={ruolo} onEsci={account.esci} onIndietro={indietro} />;
}
