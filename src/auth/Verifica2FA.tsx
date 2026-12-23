import { useState, type FormEvent } from 'react';
import { Logo } from '../components/Stemma';
import { Campo, Cornice, MessaggioErrore, useInvio } from './campi';
import { codiceValido, type Messaggio } from './sessione';

interface VistaProps {
  codice: string;
  errore?: string;
  occupato?: boolean;
  onCodice: (v: string) => void;
  onInvia: () => void;
  onEsci: () => void;
}

export function VistaVerifica({ codice, errore, occupato, onCodice, onInvia, onEsci }: VistaProps) {
  const invia = (e: FormEvent) => { e.preventDefault(); onInvia(); };
  return (
    <Cornice titolo="Verifica in due passaggi"
      testo="Scrivi il codice di 6 cifre che vedi ora nella tua app di autenticazione." logo={<Logo size={40} />}>
      <form onSubmit={invia} noValidate>
        <Campo etichetta="Codice di 6 cifre" className="codice" name="codice" inputMode="numeric"
          autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} autoFocus errore={!!errore}
          value={codice} onChange={(e) => onCodice(e.target.value)} />
        <MessaggioErrore testo={errore} />
        <button type="submit" className="auth-tasto tocco" disabled={occupato || !codiceValido(codice)}>
          {occupato ? 'Verifica in corso…' : 'Verifica'}
        </button>
      </form>
      <button type="button" className="tasto-contorno tocco" onClick={onEsci}>Esci</button>
    </Cornice>
  );
}

/** Seconda verifica a ogni accesso: password giusta, ma l'app si apre solo con il codice. */
export function Verifica2FA({ onVerifica, onEsci }: { onVerifica: (codice: string) => Promise<Messaggio>; onEsci: () => void }) {
  const [codice, setCodice] = useState('');
  const { occupato, errore, invia } = useInvio(async () => {
    const m = await onVerifica(codice);
    if (m) setCodice('');
    return m;
  });
  return <VistaVerifica codice={codice} errore={errore} occupato={occupato} onCodice={setCodice}
    onInvia={() => void invia()} onEsci={onEsci} />;
}
