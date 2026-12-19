// La Rete disegnata dai soli dati del servizio: ordine e filtro arrivano già applicati.
import { IconaPersone } from '../../components/Icone';
import { StatoVuoto } from '../../components/StatoVuoto';
import { nomeCompleto } from '../../domain/etichette';
import type { Collegato, FiltroRete, VistaRete } from '../../domain/rete';
import type { Persona } from '../../domain/types';
import { ROTTE } from '../../lib/navigazione';
import { nomiBrevi, raggruppaComune, testoIncaricoRete } from './testi';
import { Tratto } from './Tratto';
import { VocePersona } from './VocePersona';

const FILTRI: [FiltroRete, string][] = [['tutti', 'Tutti'], ['oggi', 'Oggi con un incarico']];

export function SceltaFiltro({ filtro, onFiltro }: { filtro: FiltroRete; onFiltro: (f: FiltroRete) => void }) {
  return (
    <div className="segmenti rete-filtro" role="group" aria-label="Filtro della Rete">
      {FILTRI.map(([valore, nome]) => (
        <button key={valore} type="button" aria-pressed={filtro === valore} onClick={() => onFiltro(valore)}>
          {nome}
        </button>
      ))}
    </div>
  );
}

const persone = (n: number) => (n === 1 ? '1 persona collegata' : `${n} persone collegate`);

function Righe({ righe, di }: { righe: Collegato[]; di: Persona }) {
  return (
    <ul className="blocco rete-lista">
      {righe.map((r) => {
        const [nomeMio, nomeSuo] = nomiBrevi(di, r.persona);
        return (
          <VocePersona key={r.persona.id} a={ROTTE.persona(r.persona.id)} nome={nomeCompleto(r.persona)}
            incarico={r.incaricoOggi && testoIncaricoRete(r.incaricoOggi, true)}
            attendibilita={r.incaricoOggi?.attendibilita}>
            {raggruppaComune(r.comune).map((c) => <Tratto key={c.chiave} voce={c} nomeMio={nomeMio} nomeSuo={nomeSuo} />)}
          </VocePersona>
        );
      })}
    </ul>
  );
}

/** `di`: la persona di cui si guarda la Rete (serve a dire chi aveva quale ruolo). */
export function ElencoRete({ vista, di }: { vista: VistaRete; di: Persona }) {
  const { filtro, totale, righe } = vista;
  if (totale === 0) {
    return <StatoVuoto icona={<IconaPersone size={40} />}
      testo="Nessuna persona collegata: non risultano club e stagioni condivisi con altre persone." />;
  }
  if (righe.length === 0) {
    return <StatoVuoto icona={<IconaPersone size={40} />}
      testo={`Nessuna persona collegata ha un incarico oggi. Scegli «Tutti» per vedere le ${totale}.`} />;
  }
  const oggi = righe.filter((r) => r.incaricoOggi);
  const altre = righe.filter((r) => !r.incaricoOggi);
  // Le due parti si separano solo quando ci sono entrambe (le righe arrivano già in questo ordine).
  const sezioni = filtro === 'tutti' && oggi.length > 0 && altre.length > 0;
  return (
    <>
      <p className="meta rete-conteggio">{filtro === 'tutti' ? persone(totale) : `${righe.length} di ${persone(totale)}`}</p>
      {sezioni ? (
        <>
          <h2 className="etichetta sezione">Oggi con un incarico · {oggi.length}</h2>
          <Righe righe={oggi} di={di} />
          <h2 className="etichetta sezione">Senza incarico oggi · {altre.length}</h2>
          <Righe righe={altre} di={di} />
        </>
      ) : <Righe righe={righe} di={di} />}
    </>
  );
}
