// Rete per persona (V2, fase F5d): una riga per persona collegata, filtro Tutti | Oggi con un incarico.
// Le parti disegnate dai soli dati stanno in rete/VistaRete.tsx.
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { StatoVuoto } from '../components/StatoVuoto';
import { chiavi, datiPronti, useDati } from '../data/dati';
import { nomeCompleto } from '../domain/etichette';
import type { FiltroRete } from '../domain/rete';
import { usePosizione } from '../lib/navigazione';
import { Testata } from './rete/Testata';
import { ElencoRete, SceltaFiltro } from './rete/VistaRete';
import './rete/rete.css';

export function Rete() {
  const { id = '' } = useParams();
  const { key } = useLocation();
  const [query, setQuery] = useSearchParams();
  const filtro: FiltroRete = query.get('filtro') === 'oggi' ? 'oggi' : 'tutti';

  const chiave = chiavi.rete(id, filtro);
  const vista = useDati(chiave, (s) => s.rete(id, filtro));
  const profilo = useDati(chiavi.profilo(id), (s) => s.profilo(id));
  // Tornando da un Profilo si ritrova il punto della lista.
  usePosizione(`rete:${id}:${key}`, !!vista);

  /** Il filtro non entra nella cronologia: Indietro torna alla schermata di prima. */
  const cambiaFiltro = (f: FiltroRete) => setQuery(f === 'oggi' ? { filtro: f } : {}, { replace: true });

  return (
    <main className="schermata">
      <Testata titolo="Rete" />
      {!vista && datiPronti(chiave) ? (
        <StatoVuoto testo="Persona non trovata." conTasto />
      ) : (
        <>
          {profilo && <p className="rete-di">{nomeCompleto(profilo.persona)}</p>}
          {/* Senza persone collegate il filtro non serve. */}
          {vista?.totale !== 0 && <SceltaFiltro filtro={filtro} onFiltro={cambiaFiltro} />}
          {vista && profilo && <ElencoRete vista={vista} di={profilo.persona} />}
        </>
      )}
    </main>
  );
}
