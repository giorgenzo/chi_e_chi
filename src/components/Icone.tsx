import type { SVGProps } from 'react';

/** Icone SVG con lo stesso spessore di linea. Decorative: il testo accessibile sta sul tasto. */
type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const IconaIndietro = (p: P) => (<Svg {...p}><path d="M15 5 8 12l7 7" /></Svg>);
export const IconaAvanti = (p: P) => (<Svg {...p}><path d="m9 5 7 7-7 7" /></Svg>);
export const IconaCerca = (p: P) => (<Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></Svg>);
export const IconaChiudi = (p: P) => (<Svg {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>);

/** Fonte di un dato: un foglio con le righe. */
export const IconaFonte = (p: P) => (
  <Svg {...p}>
    <path d="M7 3.5h7l4 4v13H7Z" />
    <path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6" />
  </Svg>
);

/** Due persone. */
export const IconaPersone = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3.5 19c.6-3.3 2.7-5 5.5-5s4.9 1.7 5.5 5" />
    <path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.4c1.7.7 2.7 2.2 3 4.6" />
  </Svg>
);
