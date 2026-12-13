// Icone della Novità: stesso tratto di quelle condivise (components/Icone.tsx). Decorative: accanto c'è il testo.
import type { TipoCambio } from '../../domain/novita';

const DISEGNI: Record<TipoCambio, string> = {
  // Persona con il più.
  'nuovo-incarico': 'M9.5 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3.5 20c.6-3.6 2.9-5.5 6-5.5 1.7 0 3.2.6 4.2 1.7M18 11v7M14.5 14.5h7',
  // Freccia che esce da una porta.
  uscita: 'M13 4.5H5.5v15H13M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5',
  // Sagoma tratteggiata: il posto è vuoto.
  'ruolo-vacante': 'M10.5 4.7a3.5 3.5 0 0 1 3 0M15.4 7a3.5 3.5 0 0 1 0 2M13.5 11.3a3.5 3.5 0 0 1-3 0M8.6 9a3.5 3.5 0 0 1 0-2M5.5 19.5c.2-1.2.6-2.2 1.2-3M10 14.7c1.300-.3 2.700-.3 4 0M17.3 16.500c.6.800 1 1.800 1.200 3',
  // Due frecce opposte.
  'cambio-ruolo': 'M4 8.5h15M15.5 5 19 8.5 15.5 12M20 15.500H5M8.500 12 5 15.500 8.500 19',
};

function Svg({ d, size }: { d: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export const IconaCambio = ({ tipo, size = 20 }: { tipo: TipoCambio; size?: number }) => <Svg d={DISEGNI[tipo]} size={size} />;
export const IconaGiu = () => <Svg d="m6 9.500 6 6 6-6" size={16} />;
/** Stato vuoto: un elenco senza righe. */
export const IconaNessunCambio = () => <Svg d="M5 4.500h14v15H5ZM9 12h6" size={40} />;
