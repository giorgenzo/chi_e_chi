import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EtichettaAttendibilita } from '../../components/EtichettaAttendibilita';
import { IconaAvanti } from '../../components/Icone';
import type { Attendibilita } from '../../domain/types';

/** Riga toccabile con una persona: nome (mai tagliato), incarico e, sotto, il resto. */
export function VocePersona({ a, nome, incarico, attendibilita, children }: {
  /** Dove porta il tocco. */
  a: string;
  nome: string;
  /** "Oggi: DS · Novara". */
  incarico?: string;
  /** Dell'incarico mostrato: a schermo compare solo "Fonti discordanti". */
  attendibilita?: Attendibilita;
  children?: ReactNode;
}) {
  return (
    <li>
      <Link to={a} className="riga tocco">
        <span className="corpo">
          <span className="nome">
            {nome}{' '}
            {attendibilita && <EtichettaAttendibilita attendibilita={attendibilita} />}
          </span>
          {incarico && <span className="dettaglio rete-incarico">{incarico}</span>}
          {children}
        </span>
        <IconaAvanti size={18} />
      </Link>
    </li>
  );
}
