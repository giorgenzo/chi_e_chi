// SEGNAPOSTO di F1 — questa schermata è di F2a (ramo demo2/f2a-esplora), che la riscrive.
// Mostra in modo grezzo tutte le classifiche incluse, per provare dati, rotte e passaggio "lista → scheda".
import { Attribuzione } from '../components/Attribuzione';
import { Logo, Stemma } from '../components/Stemma';
import type { ClassificaGirone } from '../data/DataService';
import { useClassifica, useCompetizioni, usePaesi } from '../data/dati';
import { etichettaZona } from '../domain/etichette';
import type { Competizione, Paese } from '../domain/types';
import { provenienzaDaClassifica, useApriClub } from '../lib/listaScheda';
import './Esplora.css';

export function Esplora() {
  const paesi = usePaesi();
  return (
    <main className="schermata esplora">
      <header className="testata">
        <Logo />
        <h1 className="sr-only">Esplora</h1>
      </header>
      {paesi?.map((p) => <BloccoPaese key={p.id} paese={p} />)}
    </main>
  );
}

function BloccoPaese({ paese }: { paese: Paese }) {
  const competizioni = useCompetizioni(paese.id);
  return (
    <section>
      <h2 className="etichetta sezione">{paese.nome}</h2>
      {competizioni?.map((c) => (c.gironi.length === 0
        ? <BloccoClassifica key={c.id} competizione={c} />
        : c.gironi.filter((g) => g.incluso).map((g) => <BloccoClassifica key={`${c.id}-${g.id}`} competizione={c} gironeId={g.id} />)
      ))}
    </section>
  );
}

function BloccoClassifica({ competizione, gironeId }: { competizione: Competizione; gironeId?: string }) {
  const k = useClassifica(competizione.id, gironeId);
  if (!k) return null;
  return <ListaClub k={k} />;
}

function ListaClub({ k }: { k: ClassificaGirone }) {
  const apriClub = useApriClub();
  const provenienza = provenienzaDaClassifica(k);
  return (
    <div className="esplora-classifica">
      <h3 className="meta">{k.etichetta}</h3>
      <Attribuzione a={k.attribuzione} />
      <ul className="lista">
        {k.righe.map((r) => (
          <li key={r.club.id}>
            <button className="card-club tocco" onClick={() => apriClub(r.club.id, provenienza)}>
              <span className="posizione numero">{r.posizione}</span>
              <Stemma club={r.club} />
              <span className="corpo">
                <span className="nome">{r.club.nome}</span>
                <span className="anteprima">{r.club.citta} · {r.punti} pt{r.zona ? ` · ${etichettaZona(r.zona)}` : ''}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
