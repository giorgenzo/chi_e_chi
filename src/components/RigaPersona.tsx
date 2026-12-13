import { Fragment } from 'react';
import { nomeCompleto } from '../domain/etichette';
import type { VoceIncarico } from '../domain/organigramma';
import { dataEstesa } from '../lib/date';
import type { ContenutoRiga } from '../lib/righeOrganigramma';
import { EtichettaAttendibilita } from './EtichettaAttendibilita';
import { IndicatorePersone } from './IndicatorePersone';

/**
 * Riga persona: ruolo sopra (1 riga, con i puntini), nome sotto (fino a 2 righe, mai tagliato),
 * nessuna etichetta di attendibilità (sta nel pannello Fonte), tranne "Fonti discordanti". Nessun tasto di contatto.
 * Stato senza nome: solo "Vacante" (con la sua fonte). Un ruolo senza dati non ha riga.
 * Con altre persone nello stesso ruolo, accanto alla riga c'è l'indicatore che apre l'elenco (`altri`).
 * Accanto al nome, in testo secondario, l'eventuale squadra seguita ("U17").
 * Sotto il nome, se la fonte riporta la data di inizio nella stagione: "In carica dal GG/MM/AAAA".
 * Cosa apre il tocco lo decide chi la usa (Profilo o pannello Fonte): `apre` serve al testo accessibile.
 */
export function RigaPersona({ ruolo, contenuto, onApri, apre = 'fonte', id, altri }: {
  /** Nome del ruolo a schermo: "Allenatore Primavera". */
  ruolo: string;
  contenuto: ContenutoRiga;
  /** Tocco sulla riga. */
  onApri?: () => void;
  /** Cosa apre `onApri`. */
  apre?: 'fonte' | 'profilo';
  /** Id dell'elemento (per portarlo in vista). */
  id?: string;
  /** Persone in più nello stesso ruolo: quante sono e come aprire l'elenco completo. */
  altri?: { quanti: number; onApri: () => void };
}) {
  const corpo = (
    <span className="corpo">
      <span className="ruolo">{ruolo}</span>
      <Contenuto c={contenuto} />
    </span>
  );

  if (!onApri) {
    return <div className={`riga ${contenuto.tipo}`} id={id}>{corpo}</div>;
  }
  const etichetta = `${ruolo}: ${testoAccessibile(contenuto)}. ${apre === 'profilo' ? 'Apri il profilo' : 'Apri la fonte'}`;
  if (altri) {
    // Due tasti affiancati (mai uno dentro l'altro): il nome apre il profilo (o la fonte), l'indicatore l'elenco.
    return (
      <div className={`riga con-altri ${contenuto.tipo}`} id={id}>
        <button type="button" className="apri" onClick={onApri} aria-label={etichetta}>{corpo}</button>
        <IndicatorePersone ruolo={ruolo} quanti={altri.quanti} onApri={altri.onApri} />
      </div>
    );
  }
  return (
    <button type="button" className={`riga tocco ${contenuto.tipo}`} id={id} onClick={onApri} aria-label={etichetta}>
      {corpo}
    </button>
  );
}

/** "Prima: Nome Cognome, fino al GG/MM/AAAA" (testo secondario, senza ruolo). */
export function testoPrecedente(v: VoceIncarico): string {
  return `Prima: ${nomeCompleto(v.persona)}${v.incarico.fine ? `, fino al ${dataEstesa(v.incarico.fine)}` : ''}`;
}

/**
 * Riga secondaria sotto un ruolo: chi lo ricopriva prima (incarico concluso nella stagione).
 * Stesso stile del testo secondario; il tocco apre il pannello Fonte dell'incarico concluso.
 */
export function RigaPrecedente({ ruolo, voce, onApri }: {
  /** Nome del ruolo a schermo, solo per chi usa il lettore di schermo. */
  ruolo: string;
  voce: VoceIncarico;
  onApri?: () => void;
}) {
  const corpo = (
    <span className="corpo">
      <span className="dettaglio">{testoPrecedente(voce)}</span>
    </span>
  );
  if (!onApri) return <div className="riga precedente">{corpo}</div>;
  return (
    <button type="button" className="riga tocco precedente" onClick={onApri}
      aria-label={`${ruolo}: ${testoPrecedente(voce)}. Apri la fonte`}>
      {corpo}
    </button>
  );
}

function Contenuto({ c }: { c: ContenutoRiga }) {
  switch (c.tipo) {
    case 'nome':
      return (
        <>
          <span className="nome">
            {nomeCompleto(c.voce.persona)}{' '}
            {c.voce.incarico.qualifica && <><span className="qualifica">· {c.voce.incarico.qualifica}</span>{' '}</>}
            <EtichettaAttendibilita attendibilita={c.voce.incarico.attendibilita} />
          </span>
          {c.voce.inCaricoDal && <span className="dettaglio">In carica dal {dataEstesa(c.voce.inCaricoDal)}</span>}
        </>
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
  }
}

function testoAccessibile(c: ContenutoRiga): string {
  switch (c.tipo) {
    case 'nome': return c.voce.incarico.qualifica ? `${nomeCompleto(c.voce.persona)}, ${c.voce.incarico.qualifica}` : nomeCompleto(c.voce.persona);
    case 'discordanti': return `fonti discordanti tra ${c.voci.map((v) => nomeCompleto(v.persona)).join(' e ')}`;
    case 'vacante': return 'vacante';
  }
}
