import { useLayoutEffect, useRef } from 'react';

/** Larghezza minima di una voce (area toccabile, DESIGN.md). Uguale a quella in Esplora.css. */
const VOCE_MIN = 44;

export interface Segmento {
  id: string;
  testo: string;
  /** Testo per il lettore di schermo, se diverso ("Girone B" per "B"). */
  etichetta?: string;
  /** In grigio: si può scegliere ma non ha dati (girone non incluso). */
  attenuato?: boolean;
}

/**
 * Un selettore di Esplora: controllo a segmenti. Con poche voci si allargano a tutta la riga;
 * con molte (i 9 gironi della Serie D) la riga scorre in orizzontale, la pagina no.
 */
export function RigaSegmenti({ nome, titolo, voci, scelto, onScegli, onRitocca }: {
  /** Nome del gruppo per il lettore di schermo ("Paese"). */
  nome: string;
  /** Titolo visibile davanti ai segmenti (es. "Girone"). */
  titolo?: string;
  voci: Segmento[];
  scelto?: string;
  onScegli: (id: string) => void;
  /** Tocco sulla voce già scelta (in Esplora, «Europa» riporta all'elenco). */
  onRitocca?: (id: string) => void;
}) {
  const riga = useRef<HTMLDivElement>(null);

  // Nessuna voce è più stretta del suo testo: lo garantisce Esplora.css (min-width: max-content).
  // Se la riga scorre, le voci si allargano quanto basta perché l'ultima visibile sia tagliata a metà:
  // così si capisce che ce ne sono altre (niente sfumature, come vuole DESIGN.md).
  useLayoutEffect(() => {
    const r = riga.current;
    if (!r) return;
    const adatta = () => {
      r.style.removeProperty('--voce-min');
      if (r.scrollWidth <= r.clientWidth + 1) return;
      const stile = getComputedStyle(r);
      const spazio = parseFloat(stile.columnGap) || 0;
      const utile = r.clientWidth - (parseFloat(stile.paddingLeft) || 0);
      const intere = Math.max(1, Math.floor(utile / (VOCE_MIN + spazio) - 0.5));
      r.style.setProperty('--voce-min', `${utile / (intere + 0.5) - spazio}px`);
    };
    adatta();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(adatta);
    ro.observe(r);
    return () => ro.disconnect();
  }, [voci.length]);

  // La voce scelta resta visibile anche se la riga scorre (es. Girone I).
  useLayoutEffect(() => {
    const r = riga.current;
    const el = r?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!r || !el || r.scrollWidth <= r.clientWidth) return;
    const sinistra = el.offsetLeft;
    const destra = sinistra + el.offsetWidth;
    if (sinistra < r.scrollLeft || destra > r.scrollLeft + r.clientWidth) {
      r.scrollLeft = sinistra - (r.clientWidth - el.offsetWidth) / 2;
    }
  }, [scelto, voci.length]);

  return (
    <div className="esplora-selettore">
      {titolo && <span className="titolo-selettore" aria-hidden="true">{titolo}</span>}
      <div ref={riga} className="segmenti esplora-segmenti" role="group" aria-label={nome}>
        {voci.map((v) => (
          <button key={v.id} type="button" aria-pressed={v.id === scelto} aria-label={v.etichetta}
            className={v.attenuato ? 'attenuato' : undefined}
            onClick={() => { if (v.id !== scelto) onScegli(v.id); else onRitocca?.(v.id); }}>
            {v.testo}
          </button>
        ))}
      </div>
    </div>
  );
}
