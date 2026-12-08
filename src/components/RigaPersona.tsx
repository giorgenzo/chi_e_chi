import { Fragment } from 'react';
import { nomeCompleto } from '../domain/etichette';
import type { ContenutoRiga } from '../lib/righeOrganigramma';
import { EtichettaAttendibilita } from './EtichettaAttendibilita';

/**
 * Riga persona: ruolo sopra (1 riga, con i puntini), nome sotto (fino a 2 righe, mai tagliato),
 * etichetta di attendibilità solo se non è Alta. Nessun tasto di contatto.
 * Stati senza nome: "Non trovato" in grigio (non toccabile), "Vacante" (con la sua fonte).
 * In V1 il tocco apre il pannello Fonte; da V2 aprirà il Profilo persona.
 */
export function RigaPersona({ ruolo, contenuto, onApri, id }: {
  /** Nome del ruolo a schermo: "Allenatore Primavera". */
  ruolo: string;
  contenuto: ContenutoRiga;
  /** Tocco sulla riga. Ignorato per "Non trovato". */
  onApri?: () => void;
  /** Id dell'elemento (per portarlo in vista). */
  id?: string;
}) {
  const corpo = (
    <span className="corpo">
      <span className="ruolo">{ruolo}</span>
      <Contenuto c={contenuto} />
    </span>
  );

  if (contenuto.tipo === 'non-trovato' || !onApri) {
    return <div className={`riga ${contenuto.tipo}`} id={id}>{corpo}</div>;
  }
  return (
    <button type="button" className={`riga tocco ${contenuto.tipo}`} id={id} onClick={onApri}
      aria-label={`${ruolo}: ${testoAccessibile(contenuto)}. Apri la fonte`}>
      {corpo}
    </button>
  );
}

function Contenuto({ c }: { c: ContenutoRiga }) {
  switch (c.tipo) {
    case 'nome':
      return (
        <span className="nome">
          {nomeCompleto(c.voce.persona)}{' '}
          <EtichettaAttendibilita attendibilita={c.voce.incarico.attendibilita} />
        </span>
      );
    case 'discordanti':
      return (
        <span className="nome">
          {c.voci.map((v, i) => (
            <Fragment key={v.incarico.id}>
              {i > 0 && <span className="oppure"> o </span>}
              {nomeCompleto(v.persona)}
            </Fragment>
          ))}{' '}
          <EtichettaAttendibilita attendibilita="fonti-discordanti" />
        </span>
      );
    case 'vacante':
      return (
        <>
          <span className="nome stato-vacante">Vacante</span>
          {c.vacante.nota && <span className="dettaglio">{c.vacante.nota}</span>}
        </>
      );
    case 'non-trovato':
      return <span className="nome stato-non-trovato">Non trovato</span>;
  }
}

function testoAccessibile(c: ContenutoRiga): string {
  switch (c.tipo) {
    case 'nome': return nomeCompleto(c.voce.persona);
    case 'discordanti': return `fonti discordanti tra ${c.voci.map((v) => nomeCompleto(v.persona)).join(' e ')}`;
    case 'vacante': return 'vacante';
    case 'non-trovato': return 'non trovato';
  }
}
