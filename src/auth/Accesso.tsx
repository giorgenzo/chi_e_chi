import { useState, type FormEvent } from 'react';
import { Logo } from '../components/Stemma';
import { Campo, Cornice, MessaggioErrore, useInvio } from './campi';
import type { Messaggio } from './sessione';

interface VistaProps {
  email: string;
  password: string;
  errore?: string;
  occupato?: boolean;
  onEmail: (v: string) => void;
  onPassword: (v: string) => void;
  onInvia: () => void;
}

/** Il modulo, senza stato: così si disegna anche con un errore. */
export function VistaAccesso({ email, password, errore, occupato, onEmail, onPassword, onInvia }: VistaProps) {
  const invia = (e: FormEvent) => { e.preventDefault(); onInvia(); };
  return (
    <Cornice titolo="Accedi" testo="Entra con l’email e la password che ti sono state date." logo={<Logo size={40} />}>
      <form onSubmit={invia} noValidate>
        <Campo etichetta="Email" type="email" name="email" autoComplete="username" inputMode="email"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} errore={!!errore}
          onChange={(e) => onEmail(e.target.value)} />
        <Campo etichetta="Password" type="password" name="password" autoComplete="current-password" required
          value={password} errore={!!errore} onChange={(e) => onPassword(e.target.value)} />
        <MessaggioErrore testo={errore} />
        <button type="submit" className="auth-tasto tocco" disabled={occupato || !email.trim() || !password}>
          {occupato ? 'Accesso in corso…' : 'Accedi'}
        </button>
      </form>
    </Cornice>
  );
}

/** Schermata di accesso: email e password. Nessuna registrazione e nessun recupero: li gestisce chi invita. */
export function Accesso({ onAccedi }: { onAccedi: (email: string, password: string) => Promise<Messaggio> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { occupato, errore, invia } = useInvio(async () => {
    const m = await onAccedi(email, password);
    if (m) setPassword(''); // dopo un errore la password si riscrive
    return m;
  });
  return <VistaAccesso email={email} password={password} errore={errore} occupato={occupato}
    onEmail={setEmail} onPassword={setPassword} onInvia={() => void invia()} />;
}
