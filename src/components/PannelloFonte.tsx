import type { DettaglioFonte, RiferimentoFonte } from '../data/DataService';
import { useFonte } from '../data/dati';
import { nomeCompleto, SPIEGAZIONE_ATTENDIBILITA } from '../domain/etichette';
import { collegamentoFonte } from '../lib/collegamentoFonte';
import { dataEstesa, tempoFa } from '../lib/date';
import { usePannello } from '../lib/navigazione';
import { EtichettaAttendibilita } from './EtichettaAttendibilita';
import { Foglio } from './Foglio';
import { IconaFonte } from './Icone';

/**
 * Pannello Fonte: nome della fonte, data di verifica, attendibilità con la frase che la spiega e
 * link all'articolo (solo per indirizzi web veri: quelli della demo sono inventati e non si aprono).
 * Con Fonti discordanti mostra le due fonti una sotto l'altra.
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
  return <DettagliFonte d={d} />;
}

/** Il contenuto di una voce del pannello, dai soli dati. */
export function DettagliFonte({ d }: { d: DettaglioFonte }) {
  const chi = d.persona ? nomeCompleto(d.persona) : 'Ruolo vacante';
  return (
    <section className="voce-fonte">
      <div className="meta">{chi} · {d.ruolo} · {d.club.nome}</div>
      {d.dicitura && <div className="dettaglio">Qualifica ufficiale: {d.dicitura}</div>}
      {d.nota && <div className="dettaglio">{d.nota}</div>}
      <div className="fonte-nome"><IconaFonte size={18} /> {d.fonte.nome}</div>
      <div className="fonte-righe">
        <span>Verificato il {dataEstesa(d.verificatoIl)} ({tempoFa(d.verificatoIl)})</span>
        {d.attendibilita && (
          <>
            <span>Attendibilità <EtichettaAttendibilita attendibilita={d.attendibilita} sempre /></span>
            <span>{SPIEGAZIONE_ATTENDIBILITA[d.attendibilita]}</span>
          </>
        )}
      </div>
      <Articolo indirizzo={d.fonte.indirizzo} />
    </section>
  );
}

function Articolo({ indirizzo }: { indirizzo: string }) {
  const c = collegamentoFonte(indirizzo);
  if (c.tipo === 'nessuno') return null;
  if (c.tipo === 'finto') return <div className="fonte-finta">Link disponibile con i dati reali</div>;
  return <a className="fonte-link" href={c.url} target="_blank" rel="noopener noreferrer">Apri articolo</a>;
}

/** Mostra il pannello Fonte quando è aperto (sta nella cronologia), qualunque sia la schermata. */
export function PannelloFonteHost() {
  const { aperto, chiudi } = usePannello();
  if (aperto?.tipo !== 'fonte') return null;
  return <PannelloFonte rif={aperto.rif} onChiudi={chiudi} />;
}
