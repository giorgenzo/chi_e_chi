import { useId, useState, type ReactNode } from 'react';
import './auth.css';
import type { Messaggio } from './sessione';

/** Campo con etichetta sopra (mai solo un segnaposto: sparisce quando si scrive). */
export function Campo(
  { etichetta, errore, ...input }: { etichetta: string; errore?: boolean } & React.InputHTMLAttributes<HTMLInputElement>,
) {
  const id = useId();
  return (
    <div className="auth-campo">
      <label htmlFor={id}>{etichetta}</label>
      <input id={id} aria-invalid={errore || undefined} {...input} />
    </div>
  );
}

/** Messaggio d'errore sotto il campo: annunciato dai lettori di schermo. */
export function MessaggioErrore({ testo }: { testo?: string }) {
  return testo ? <p className="auth-errore" role="alert">{testo}</p> : null;
}

/** Cornice delle schermate di accesso: logo (quello che c'è già in Esplora), titolo e frase. */
export function Cornice({ titolo, testo, logo, children }: { titolo: string; testo?: string; logo: ReactNode; children: ReactNode }) {
  return (
    <main className="schermata auth">
      <div className="logo">{logo}</div>
      <h1 className="titolo">{titolo}</h1>
      {testo && <p className="testo">{testo}</p>}
      {children}
    </main>
  );
}

/**
 * Esegue un'azione che può dare un messaggio d'errore, una alla volta.
 * Con `azzera` il messaggio si toglie appena l'utente riprende a scrivere.
 */
export function useInvio(azione: () => Promise<Messaggio>) {
  const [occupato, setOccupato] = useState(false);
  const [errore, setErrore] = useState<string>();
  const invia = async () => {
    if (occupato) return;
    setOccupato(true);
    setErrore(undefined);
    try {
      setErrore(await azione());
    } finally {
      setOccupato(false);
    }
  };
  return { occupato, errore, invia, azzera: () => setErrore(undefined) };
}
