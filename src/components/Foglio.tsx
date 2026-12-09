import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Pannello dal basso con sfondo scurito. Si chiude toccando fuori o con Indietro
 * (va aperto con `usePannello().apri`, così sta nella cronologia).
 */
export function Foglio({ titolo, sottotitolo, onChiudi, children }: {
  titolo: string; sottotitolo?: string; onChiudi: () => void; children: ReactNode;
}) {
  return createPortal(
    <>
      <div className="velo" onClick={onChiudi} />
      <div className="pannello fisso" role="dialog" aria-modal="true" aria-label={titolo}>
        <div className="maniglia" />
        <h2>{titolo}</h2>
        {sottotitolo && <div className="meta sotto">{sottotitolo}</div>}
        {children}
      </div>
    </>,
    document.body,
  );
}
