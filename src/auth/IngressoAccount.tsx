import { useLocation, useNavigate } from 'react-router-dom';
import { SEZIONI } from '../lib/navigazione';
import './auth.css';

export const ROTTA_ACCOUNT = '/account';

/** Punto d'ingresso discreto all'Account: un'icona in alto a destra, solo nelle due sezioni (Esplora, Novità). */
export function IngressoAccount() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!(SEZIONI as readonly string[]).includes(pathname)) return null;
  return (
    <button type="button" className="ingresso-account tasto-icona tocco" aria-label="Account" onClick={() => navigate(ROTTA_ACCOUNT)}>
      <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8.5" r="3.6" />
        <path d="M4.8 20c.7-3.7 3.5-5.7 7.2-5.7s6.5 2 7.2 5.7" />
      </svg>
    </button>
  );
}
