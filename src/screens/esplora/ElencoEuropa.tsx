import { IconaIndietro } from '../../components/Icone';
import { sottotitoloCampionato, titoloCampionato, type Campionato } from './europa';

/** L'elenco di Europa: una card per campionato, con il paese in evidenza. Nomi mai tagliati. */
export function ElencoCampionati({ campionati, onApri }: { campionati: Campionato[]; onApri: (id: string) => void }) {
  return (
    <ul className="lista" aria-label="Campionati">
      {campionati.map((c) => (
        <li key={c.competizione.id}>
          <button type="button" data-campionato={c.competizione.id} className="card-club tocco esplora-campionato"
            onClick={() => onApri(c.competizione.id)}>
            <span className="corpo">
              <span className="nome">{c.paese.nome}</span>
              <span className="meta">{sottotitoloCampionato(c)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** La riga fissa sopra i club di un campionato estero: tutta la riga riporta all'elenco. */
export function RitornoCampionati({ campionato, onElenco }: { campionato: Campionato; onElenco: () => void }) {
  return (
    <button type="button" className="esplora-ritorno tocco" onClick={onElenco}>
      <span className="indietro"><IconaIndietro size={20} />Campionati</span>
      <span className="aperto">{titoloCampionato(campionato)}</span>
    </button>
  );
}
