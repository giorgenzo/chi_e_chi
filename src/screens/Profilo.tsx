// SEGNAPOSTO (F4): mostra i dati del servizio, senza design. La schermata vera è di F5c.
import { Link, useParams } from 'react-router-dom';
import { datiPronti, useDati } from '../data/dati';
import { nomeCompleto } from '../domain/etichette';
import type { VoceStorico } from '../domain/profilo';
import { ROTTE, useIndietro } from '../lib/navigazione';

export function Profilo() {
  const { id = '' } = useParams();
  const chiave = `profilo:${id}`;
  const p = useDati(chiave, (s) => s.profilo(id));
  const indietro = useIndietro();
  const riga = (v: VoceStorico) => `${v.ruolo} · ${v.club.nome} · ${v.dalla}${v.alla ? `, fino al ${v.alla}` : ''}`;

  return (
    <main className="schermata">
      <header className="testata">
        <button type="button" className="tasto-contorno tocco" onClick={indietro}>Indietro</button>
        <h1 className="titolo">{p ? nomeCompleto(p.persona) : 'Profilo'}</h1>
      </header>
      {!p && datiPronti(chiave) && <p>Persona non trovata.</p>}
      {p && (
        <>
          <p>{p.attuale ? `Oggi: ${riga(p.attuale)}` : p.ultimo ? `Ultimo incarico: ${riga(p.ultimo)}` : 'Nessun incarico'}</p>
          <ul>{p.storico.map((v) => <li key={v.rif.id}>{riga(v)}</li>)}</ul>
          <ul>{p.carriera.map((v) => <li key={v.rif.id}>{v.club.nome} · {v.dalla} – {v.alla}</li>)}</ul>
          <p><Link to={ROTTE.rete(id)}>{p.rete.totale} persone collegate</Link></p>
          <ul>{p.rete.anteprima.map((r) => <li key={r.persona.id}>{nomeCompleto(r.persona)}</li>)}</ul>
          <p><Link to={ROTTE.confronto(id)}>Confronta con…</Link></p>
        </>
      )}
    </main>
  );
}
