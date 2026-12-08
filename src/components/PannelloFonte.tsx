import type { RiferimentoFonte } from '../data/DataService';
import { useFonte } from '../data/dati';
import { nomeCompleto } from '../domain/etichette';
import { dataEstesa, tempoFa } from '../lib/date';
import { usePannello } from '../lib/navigazione';
import { EtichettaAttendibilita } from './EtichettaAttendibilita';
import { Foglio } from './Foglio';
import { IconaFonte } from './Icone';

/**
 * Pannello Fonte: nome della fonte, indirizzo (testo, NON apribile: le fonti della demo sono inventate),
 * data di verifica e attendibilità. Con Fonti discordanti mostra le due fonti una sotto l'altra.
 */
export function PannelloFonte({ rif, onChiudi }: { rif: RiferimentoFonte[]; onChiudi: () => void }) {
  return (
    <Foglio titolo={rif.length > 1 ? 'Fonti discordanti' : 'Fonte'} onChiudi={onChiudi}>
      {rif.map((r) => <VoceFonte key={`${r.tipo}:${r.id}`} rif={r} />)}
    </Foglio>
  );
}

function VoceFonte({ rif }: { rif: RiferimentoFonte }) {
  const d = useFonte(rif);
  if (!d) return <div className="voce-fonte" aria-busy="true" />;
  const chi = d.persona ? nomeCompleto(d.persona) : 'Ruolo vacante';
  return (
    <section className="voce-fonte">
      <div className="meta">{chi} · {d.ruolo} · {d.club.nome}</div>
      {d.nota && <div className="dettaglio">{d.nota}</div>}
      <div className="fonte-nome"><IconaFonte size={18} /> {d.fonte.nome}</div>
      {/* Indirizzo come testo: nessun link apribile tranne l'attribuzione della classifica. */}
      <div className="fonte-indirizzo">{d.fonte.indirizzo}</div>
      <div className="fonte-righe">
        <span>Verificato il {dataEstesa(d.verificatoIl)} ({tempoFa(d.verificatoIl)})</span>
        {d.attendibilita && (
          <span>Attendibilità <EtichettaAttendibilita attendibilita={d.attendibilita} sempre /></span>
        )}
      </div>
    </section>
  );
}

/** Mostra il pannello Fonte quando è aperto (sta nella cronologia), qualunque sia la schermata. */
export function PannelloFonteHost() {
  const { aperto, chiudi } = usePannello();
  if (aperto?.tipo !== 'fonte') return null;
  return <PannelloFonte rif={aperto.rif} onChiudi={chiudi} />;
}
