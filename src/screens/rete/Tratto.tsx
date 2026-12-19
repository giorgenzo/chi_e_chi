import type { Club } from '../../domain/types';
import { fraseCome, type VoceComune } from './testi';

type Voce = Pick<VoceComune, 'mio' | 'suo' | 'stagioni'> & { club: Club };

/** Un club condiviso: «Club · stagioni» e sotto come erano, con i nomi accanto ai ruoli (mai «lui / l'altro»). */
export function Tratto({ voce, nomeMio, nomeSuo }: { voce: Voce; nomeMio: string; nomeSuo: string }) {
  const frase = fraseCome(voce, nomeMio, nomeSuo);
  return (
    <span className="rete-tratto">
      <span className="rete-tratto-club">{voce.club.nome} <span className="rete-stagioni">{voce.stagioni}</span></span>
      {frase.tipo === 'insieme' ? (
        <span className="dettaglio">{frase.testo}</span>
      ) : (
        <span className="dettaglio">
          <span className="rete-parte"><span className="rete-chi">{frase.mio.nome}</span>: {frase.mio.ruoli}</span>
          <span className="rete-parte"><span className="rete-chi">{frase.suo.nome}</span>: {frase.suo.ruoli}</span>
        </span>
      )}
    </span>
  );
}
