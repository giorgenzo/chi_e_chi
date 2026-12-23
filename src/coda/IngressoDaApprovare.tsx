import { useLocation, useNavigate } from 'react-router-dom';
import { SEZIONI } from '../lib/navigazione';
import { useCoda } from './contesto';
import { ROTTA_DA_APPROVARE } from './DaApprovare';
import './coda.css';

/** Il disegno: un'icona con il numero delle proposte in attesa (se ce ne sono). */
export function VistaIngresso({ inAttesa, onApri }: { inAttesa?: number; onApri: () => void }) {
  const etichetta = inAttesa ? `Da approvare, ${inAttesa} in attesa` : 'Da approvare';
  return (
    <button type="button" className="ingresso-coda tasto-icona tocco" aria-label={etichetta} onClick={onApri}>
      <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 5H6.5A1.5 1.5 0 0 0 5 6.5v13A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 17.5 5H16" />
        <rect x="8" y="3" width="8" height="4" rx="1.2" />
        <path d="m9 14 2.2 2.2L15.5 12" />
      </svg>
      {inAttesa ? <span className="ingresso-coda-numero numero" aria-hidden="true">{inAttesa > 99 ? '99+' : inAttesa}</span> : null}
    </button>
  );
}

/**
 * Punto d'ingresso alla coda, accanto a quello dell'Account: solo nelle due sezioni e solo per gli Admin.
 * Un Collaboratore (o chi non si sa ancora chi sia) non lo vede.
 */
export function IngressoDaApprovare() {
  const c = useCoda();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!c || c.stato.ruolo !== 'admin') return null;
  if (!(SEZIONI as readonly string[]).includes(pathname)) return null;
  return <VistaIngresso inAttesa={c.stato.inAttesa} onApri={() => navigate(ROTTA_DA_APPROVARE)} />;
}
