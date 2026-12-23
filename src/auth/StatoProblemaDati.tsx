import type { ReactNode } from 'react';
import './auth.css';

/** Perché i dati non si vedono: la lettura è fallita, oppure l'utente non è Membro di nessuna organizzazione. */
export type ProblemaDati = 'errore' | 'non-abilitato';

const TESTI: Record<ProblemaDati, { titolo: string; testo: string }> = {
  errore: { titolo: 'Non riesco a caricare i dati', testo: 'Controlla la connessione e riprova.' },
  'non-abilitato': {
    titolo: 'Account non abilitato',
    testo: 'Hai fatto l’accesso, ma questo account non può ancora vedere i dati. Chiedi a chi ti ha invitato di abilitarlo.',
  },
};

const Icona = ({ percorso }: { percorso: string }) => (
  <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={percorso} />
  </svg>
);

/** Messaggio a tutta pagina con Riprova (se c'è) ed Esci (se c'è un accesso). */
export function SchermataMessaggio(
  { titolo, testo, icona, onRiprova, onEsci }: {
    titolo: string; testo: string; icona?: ReactNode; onRiprova?: () => void; onEsci?: () => void;
  },
) {
  return (
    <main className="schermata auth auth-messaggio" role="alert">
      {icona}
      <h1 className="titolo">{titolo}</h1>
      <p className="testo">{testo}</p>
      {onRiprova && <button type="button" className="auth-tasto tocco" onClick={onRiprova}>Riprova</button>}
      {onEsci && <button type="button" className="tasto-contorno tocco" onClick={onEsci}>Esci</button>}
    </main>
  );
}

export function StatoProblemaDati(
  { problema, onRiprova, onEsci }: { problema: ProblemaDati; onRiprova: () => void; onEsci?: () => void },
) {
  const { titolo, testo } = TESTI[problema];
  const icona = problema === 'errore'
    ? <Icona percorso="M12 4 3 19.5h18ZM12 10v4.5M12 17.2v.1" />
    : <Icona percorso="M12 3.5 5 6v5.5c0 4.2 2.8 7.4 7 9 4.2-1.6 7-4.8 7-9V6ZM9 9l6 6M15 9l-6 6" />;
  return <SchermataMessaggio titolo={titolo} testo={testo} icona={icona} onRiprova={onRiprova} onEsci={onEsci} />;
}
