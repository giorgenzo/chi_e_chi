// Novità (V2, fase F5e): i Cambi dal più recente, il riepilogo della settimana in cima e i filtri.
// I filtri restano in memoria: tornando da un Profilo o da una scheda si ritrovano, con la stessa posizione.
// Il disegno sta in novita/VistaNovita.tsx, la logica in novita/logica.ts.
import { useEffect, useRef, useState } from 'react';
import { useDati } from '../data/dati';
import type { FiltriNovita } from '../domain/novita';
import { usePannello, usePosizione } from '../lib/navigazione';
import { chiaveFiltri, conFiltro, leggiFiltri, ruoloValido, salvaFiltri } from './novita/logica';
import { VistaNovita } from './novita/VistaNovita';
import './novita/Novita.css';

export function Novita() {
  const [filtri, setFiltri] = useState(leggiFiltri);
  const k = chiaveFiltri(filtri);
  const oggi = useDati('novita:oggi', (s) => s.dataRiferimento());
  // Cambiando filtro resta il disegno di prima finché arriva quello nuovo: la pagina non salta.
  const cambi = useUltimo(useDati(`novita:cambi:${k}`, (s) => s.novita(filtri)));
  const settimana = useUltimo(useDati(`novita:settimana:${k}`, (s) => s.riepilogoSettimana(filtri)));
  const opzioniOra = useDati(`novita:opzioni:${k}`, (s) => s.opzioniNovita(filtri));
  const opzioni = useUltimo(opzioniOra);
  const dati = oggi && cambi && settimana && opzioni ? { oggi, cambi, settimana, opzioni } : undefined;
  usePosizione('novita', !!dati);
  const { apri } = usePannello();

  const cambiaFiltri = (nuovi: FiltriNovita) => {
    salvaFiltri(nuovi);
    setFiltri(nuovi);
  };
  const filtra = (campo: keyof FiltriNovita, id: string | undefined) => cambiaFiltri(conFiltro(filtri, campo, id));
  // Cambiando competizione il ruolo scelto può non esserci più: non deve restare un filtro che non si vede.
  useEffect(() => {
    if (opzioniOra && !ruoloValido(filtri, opzioniOra)) cambiaFiltri(conFiltro(filtri, 'ruoloId', undefined));
  });

  return (
    <main className="schermata novita">
      <header className="testata"><h1 className="titolo">Novità</h1></header>
      {dati && (
        <VistaNovita {...dati} filtri={filtri} onFiltro={filtra}
          onFonte={(rif) => apri({ tipo: 'fonte', rif: [rif] })} />
      )}
    </main>
  );
}

/** L'ultimo valore arrivato. */
function useUltimo<T>(valore: T | undefined): T | undefined {
  const ultimo = useRef(valore);
  if (valore !== undefined) ultimo.current = valore;
  return ultimo.current;
}
