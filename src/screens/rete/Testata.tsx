import { IconaIndietro } from '../../components/Icone';
import { useIndietro } from '../../lib/navigazione';

/** Freccia ‹ e titolo delle schermate Rete e Confronto. */
export function Testata({ titolo }: { titolo: string }) {
  const indietro = useIndietro();
  return (
    <header className="testata">
      <button type="button" className="tasto-icona" aria-label="Indietro" onClick={indietro}><IconaIndietro /></button>
      <h1 className="titolo">{titolo}</h1>
    </header>
  );
}
