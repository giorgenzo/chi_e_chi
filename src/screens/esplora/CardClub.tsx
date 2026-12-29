import { Stemma } from '../../components/Stemma';
import { descrizioneCard, type CardClub as DatiCard } from './modello';

/**
 * Card compatta di un club: striscia della zona · posizione · stemma · nome, città e zona · punti.
 * La città c'è solo dove la lista la mostra (Serie D e fuori dall'Italia).
 * Il nome va a capo (fino a 2 righe) e non si taglia mai. La zona ha sempre anche il suo nome: il colore da solo non basta.
 * Senza classifica: niente posizione né punti.
 */
export function CardClub({ card, evidenziata, onApri }: { card: DatiCard; evidenziata: boolean; onApri: () => void }) {
  const { club, citta, posizione, punti, zona } = card;
  return (
    <button type="button" data-club={club.id} aria-label={descrizioneCard(card)}
      className={`card-club tocco esplora-card${zona ? ` zona-${zona.tipo}` : ''}${evidenziata ? ' evidenzia' : ''}`}
      onClick={onApri}>
      {zona && <span className="striscia" aria-hidden="true" />}
      {posizione !== undefined && <span className="posizione numero">{posizione}</span>}
      <Stemma club={club} />
      <span className="corpo">
        <span className="nome">{club.nome}</span>
        {(citta || zona) && (
          <span className="sotto">
            {citta && <span className="citta">{citta}</span>}
            {zona && <span className="zona">{zona.etichetta}</span>}
          </span>
        )}
      </span>
      {punti !== undefined && (
        <span className="punti">
          <span className="valore numero">{punti}</span>
          <span className="unita">pt</span>
        </span>
      )}
    </button>
  );
}
