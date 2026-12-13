// SEGNAPOSTO (F4): mostra i dati del servizio, senza design. La schermata vera e la scelta della persona sono di F5d.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { datiPronti, useDati } from '../data/dati';
import { nomeCompleto } from '../domain/etichette';
import { ROTTE, useIndietro } from '../lib/navigazione';

export function Confronto() {
  const { id = '', altra } = useParams();
  const indietro = useIndietro();

  return (
    <main className="schermata">
      <header className="testata">
        <button type="button" className="tasto-contorno tocco" onClick={indietro}>Indietro</button>
        <h1 className="titolo">Confronto</h1>
      </header>
      {altra ? <Risultato a={id} b={altra} /> : <Scelta di={id} />}
    </main>
  );
}

function Scelta({ di }: { di: string }) {
  const [testo, setTesto] = useState('');
  const trovate = useDati(`persone:${di}:${testo}`, (s) => s.cercaPersone(testo, { escludi: di }));
  return (
    <>
      <label>Seconda persona <input value={testo} onChange={(e) => setTesto(e.target.value)} /></label>
      <ul>
        {trovate?.map((t) => (
          <li key={t.persona.id}>
            <Link to={ROTTE.confronto(di, t.persona.id)} replace>{nomeCompleto(t.persona)}</Link>
            {t.incarico && ` · ${t.incarico.ruolo}, ${t.incarico.club.nome}`}
          </li>
        ))}
      </ul>
    </>
  );
}

function Risultato({ a, b }: { a: string; b: string }) {
  const chiave = `confronto:${a}:${b}`;
  const c = useDati(chiave, (s) => s.confronto(a, b));
  if (!c) return datiPronti(chiave) ? <p>Confronto non disponibile.</p> : null;
  return (
    <>
      <p>{nomeCompleto(c.a)} e {nomeCompleto(c.b)}</p>
      {c.inComune.length === 0 && c.conoscenze.length === 0 && <p>Nessun club in comune e nessuna conoscenza in comune</p>}
      <ul>{c.inComune.map((x) => <li key={x.club.id + x.stagione}>{x.club.nome} {x.stagione}</li>)}</ul>
      <ul>{c.conoscenze.map((x) => <li key={x.persona.id}>{nomeCompleto(x.persona)}</li>)}</ul>
    </>
  );
}
