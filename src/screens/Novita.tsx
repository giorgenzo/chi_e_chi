// SEGNAPOSTO (F4): mostra i dati del servizio, senza design. La schermata vera è di F5e.
import { Link } from 'react-router-dom';
import { datiPronti, useDati } from '../data/dati';
import { ETICHETTA_CAMBIO, nomeCompleto } from '../domain/etichette';
import { TIPI_CAMBIO } from '../domain/novita';
import { dataEstesa } from '../lib/date';
import { ROTTE, usePosizione } from '../lib/navigazione';

export function Novita() {
  const cambi = useDati('novita', (s) => s.novita());
  const settimana = useDati('novita:settimana', (s) => s.riepilogoSettimana());
  usePosizione('novita', datiPronti('novita'));

  return (
    <main className="schermata">
      <header className="testata"><h1 className="titolo">Novità</h1></header>
      {settimana && (
        <p className="meta">
          Dal {dataEstesa(settimana.dal)} al {dataEstesa(settimana.al)}:{' '}
          {TIPI_CAMBIO.map((t) => `${ETICHETTA_CAMBIO[t]} ${settimana.perTipo[t]}`).join(' · ')}
        </p>
      )}
      <ul>
        {cambi?.map((c) => (
          <li key={c.id}>
            {dataEstesa(c.data)} · {ETICHETTA_CAMBIO[c.tipo]} · {c.ruolo} ·{' '}
            {c.persona
              ? <Link to={ROTTE.persona(c.persona.id)}>{nomeCompleto(c.persona)}</Link>
              : 'Vacante'}{' '}
            · <Link to={ROTTE.club(c.club.id)}>{c.club.nome}</Link>
            {c.persona && <> · <Link to={ROTTE.rete(c.persona.id)}>Chi conosce?</Link></>}
          </li>
        ))}
      </ul>
    </main>
  );
}
