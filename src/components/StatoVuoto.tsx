import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROTTE } from '../lib/navigazione';

/** Stato vuoto: icona sobria, una riga che spiega cosa succede, tasto facoltativo "Vai a Esplora". */
export function StatoVuoto({ icona, testo, conTasto = false }: { icona?: ReactNode; testo: string; conTasto?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="vuoto">
      {icona}
      <p>{testo}</p>
      {conTasto && (
        <button className="tasto-contorno tocco" style={{ padding: '0 16px' }} onClick={() => navigate(ROTTE.esplora)}>
          Vai a Esplora
        </button>
      )}
    </div>
  );
}
