import { useLocation } from 'react-router-dom';
import { ROTTE, SEZIONI, useVaiSezione, type Sezione } from '../lib/navigazione';

/** Barra in basso con due voci (IPOTESI n. 50). Si vede solo nelle due sezioni, non nelle schermate interne. */
export function BarraNavigazione() {
  const { pathname } = useLocation();
  const vai = useVaiSezione();
  if (!(SEZIONI as readonly string[]).includes(pathname)) return null;

  const voce = (a: Sezione, testo: string, disegno: string) => (
    <button type="button" className="tocco" aria-current={pathname === a ? 'page' : undefined} onClick={() => vai(a)}>
      <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={disegno} />
      </svg>
      {testo}
    </button>
  );

  return (
    <nav className="barra-nav fisso" aria-label="Sezioni">
      {voce(ROTTE.esplora, 'Esplora', 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm3.5 5-2 5-5 2 2-5Z')}
      {voce(ROTTE.novita, 'Novità', 'M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15Zm4 3.5h4')}
    </nav>
  );
}
