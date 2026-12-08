import { useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';

/** Lo swipe che parte entro questa distanza dal bordo è "indietro" (lo gestisce il telefono). */
export const BORDO_SWIPE = 24;

/**
 * Swipe orizzontale (es. tra club nella scheda): segue il dito, al rilascio passa all'elemento vicino.
 * Ignora i tocchi che partono dal bordo (lì è "indietro") e i movimenti verticali.
 * Uso: `const s = useSwipe({...}); <div {...s.gestori} style={s.stile}>`; l'elemento deve avere
 * `touch-action: pan-y` (classe `swipe-area`).
 */
export function useSwipe(o: { puoAvanti: boolean; puoIndietro: boolean; onAvanti: () => void; onIndietro: () => void }) {
  const [dx, setDx] = useState(0);
  const [rilascio, setRilascio] = useState(false);
  const g = useRef<{ x: number; y: number; t: number; dir: 'h' | 'v' | null; id: number } | null>(null);
  const trascinato = useRef(false);

  const fine = (e: PointerEvent) => {
    const s = g.current;
    g.current = null;
    if (!s || s.dir !== 'h') return;
    const d = e.clientX - s.x;
    const v = Math.abs(d) / Math.max(1, e.timeStamp - s.t);
    const largo = window.innerWidth;
    const supera = Math.abs(d) > largo * 0.25 || (v > 0.5 && Math.abs(d) > 40);
    setRilascio(true);
    const vai = supera && d < 0 && o.puoAvanti ? o.onAvanti : supera && d > 0 && o.puoIndietro ? o.onIndietro : null;
    if (!vai) { setDx(0); return; }
    // L'elemento esce dal lato dello swipe (180 ms), poi entra quello vicino.
    setDx(d < 0 ? -largo : largo);
    setTimeout(() => { setRilascio(false); setDx(0); vai(); }, 180);
  };

  const stile: CSSProperties = {
    transform: dx ? `translateX(${dx}px)` : undefined,
    transition: rilascio ? 'transform var(--t-swipe) ease-out' : 'none',
  };

  return {
    stile,
    gestori: {
      onPointerDown(e: PointerEvent) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.clientX < BORDO_SWIPE || e.clientX > window.innerWidth - BORDO_SWIPE) return;
        g.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, dir: null, id: e.pointerId };
        trascinato.current = false;
      },
      onPointerMove(e: PointerEvent) {
        const s = g.current;
        if (!s || s.id !== e.pointerId) return;
        const ddx = e.clientX - s.x, ddy = e.clientY - s.y;
        if (!s.dir) {
          if (Math.abs(ddx) < 10 && Math.abs(ddy) < 10) return;
          s.dir = Math.abs(ddx) > Math.abs(ddy) ? 'h' : 'v';
          if (s.dir === 'h') {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            trascinato.current = true;
          }
        }
        if (s.dir !== 'h') return;
        // Resistenza se non c'è niente da quella parte.
        const bloccato = (ddx < 0 && !o.puoAvanti) || (ddx > 0 && !o.puoIndietro);
        setRilascio(false);
        setDx(bloccato ? ddx / 4 : ddx);
      },
      onPointerUp: fine,
      onPointerCancel: fine,
      onClickCapture(e: MouseEvent) {
        // Dopo un trascinamento il tocco non deve aprire nulla.
        if (trascinato.current) { e.preventDefault(); e.stopPropagation(); trascinato.current = false; }
      },
    },
  };
}
