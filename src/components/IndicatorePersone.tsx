import { IconaPersone } from './Icone';

/**
 * Persone in più nello stesso ruolo, accanto alla prima: icona e "+N"; il tocco apre l'elenco completo.
 * Il simbolo sta solo qui: per cambiarlo (per esempio con una freccetta senza numero) si tocca questo file.
 */
export function IndicatorePersone({ ruolo, quanti, onApri }: {
  /** Nome del ruolo a schermo, solo per chi usa il lettore di schermo. */
  ruolo: string;
  /** Quante persone oltre a quelle già nella riga. */
  quanti: number;
  onApri: () => void;
}) {
  const persone = quanti === 1 ? "un'altra persona" : `altre ${quanti} persone`;
  return (
    <button type="button" className="indicatore-persone tocco" onClick={onApri}
      aria-label={`${ruolo}: ${persone}. Apri l'elenco completo`}>
      <IconaPersone size={18} />
      <span className="numero">+{quanti}</span>
    </button>
  );
}
