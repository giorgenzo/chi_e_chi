// SEGNAPOSTO (F4): mostra i dati del servizio, senza design. La schermata vera è di F5d.
import { Link, useParams } from 'react-router-dom';
import { datiPronti, useDati } from '../data/dati';
import { nomeCompleto } from '../domain/etichette';
import { ROTTE, useIndietro } from '../lib/navigazione';

export function Rete() {
  const { id = '' } = useParams();
  const chiave = `rete:${id}`;
  const rete = useDati(chiave, (s) => s.rete(id));
  const indietro = useIndietro();

  return (
    <main className="schermata">
      <header className="testata">
        <button type="button" className="tasto-contorno tocco" onClick={indietro}>Indietro</button>
        <h1 className="titolo">Rete</h1>
      </header>
      {!rete && datiPronti(chiave) && <p>Persona non trovata.</p>}
      {rete && <p className="meta">{rete.totale} persone collegate</p>}
      <ul>
        {rete?.righe.map((r) => (
          <li key={r.persona.id}>
            <Link to={ROTTE.persona(r.persona.id)}>{nomeCompleto(r.persona)}</Link>
            {r.incaricoOggi && ` (oggi: ${r.incaricoOggi.ruolo}, ${r.incaricoOggi.club.nome})`}
            {' — '}
            {r.comune.map((c) => `${c.club.nome} ${c.stagione} · ${c.come}`).join('; ')}
          </li>
        ))}
      </ul>
    </main>
  );
}
