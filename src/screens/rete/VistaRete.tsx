// La Rete disegnata dai soli dati del servizio: ordine e filtro arrivano già applicati.
import { IconaPersone } from '../../components/Icone';
import { StatoVuoto } from '../../components/StatoVuoto';
import { nomeCompleto } from '../../domain/etichette';
import type { FiltroRete, VistaRete } from '../../domain/rete';
import { ROTTE } from '../../lib/navigazione';
import { raggruppaComune, testoIncaricoRete } from './testi';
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

export function ElencoRete({ vista }: { vista: VistaRete }) {
  const { filtro, totale, righe } = vista;
  if (totale === 0) return <StatoVuoto icona={<IconaPersone size={40} />} testo="Nessuna persona collegata" />;
  return (
    <>
      <p className="meta rete-conteggio">{filtro === 'tutti' ? persone(totale) : `${righe.length} di ${persone(totale)}`}</p>
      {righe.length === 0 ? (
        <StatoVuoto icona={<IconaPersone size={40} />} testo="Nessuna persona collegata ha un incarico oggi" />
      ) : (
        <ul className="blocco rete-lista">
          {righe.map((r) => (
            <VocePersona key={r.persona.id} a={ROTTE.persona(r.persona.id)} nome={nomeCompleto(r.persona)}
              incarico={r.incaricoOggi && testoIncaricoRete(r.incaricoOggi, true)}
              attendibilita={r.incaricoOggi?.attendibilita}>
              {raggruppaComune(r.comune).map((c) => (
                <span key={c.chiave} className="dettaglio">{c.club.nome} {c.stagioni} · {c.come}</span>
              ))}
            </VocePersona>
          ))}
        </ul>
      )}
    </>
  );
}
