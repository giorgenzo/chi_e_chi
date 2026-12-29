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
 * Sotto il nome, per chi li ha: qualifica ufficiale, "Segue: …" e "Risponde a: …". Se il responsabile è collegato,
 * "Risponde a" è un tasto a sé (sotto, mai dentro quello della riga) che ne apre il profilo.
 * Sotto il nome, se la fonte riporta la data di inizio nella stagione: "In carica dal GG/MM/AAAA".
 * Cosa apre il tocco lo decide chi la usa (Profilo o pannello Fonte): `apre` serve al testo accessibile.
 */
export function RigaPersona({ ruolo, contenuto, onApri, apre = 'fonte', id, altri, onResponsabile }: {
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
  /** Tocco su "Risponde a", quando il responsabile è una persona dell'app. */
  onResponsabile?: (personaId: string) => void;
}) {
  const capo = contenuto.tipo === 'nome' ? contenuto.voce.dettagli?.responsabile : undefined;
  const collegato = capo?.personaId && onApri && onResponsabile ? { nome: capo.nome, id: capo.personaId } : undefined;
  const corpo = (
    <span className="corpo">
      <span className="ruolo">{ruolo}</span>
      <Contenuto c={contenuto} collegato={!!collegato} />
    </span>
  );

  if (!onApri) {
    return <div className={`riga ${contenuto.tipo}`} id={id}>{corpo}</div>;
  }
  const etichetta =
    `${ruolo}: ${testoAccessibile(contenuto, !!collegato)}. ${apre === 'profilo' ? 'Apri il profilo' : 'Apri la fonte'}`;
  if (collegato) {
    return (
      <div className={`riga con-risponde ${contenuto.tipo}`} id={id}>
        <div className="sopra">
          <button type="button" className="apri" onClick={onApri} aria-label={etichetta}>{corpo}</button>
          {altri && <IndicatorePersone ruolo={ruolo} quanti={altri.quanti} onApri={altri.onApri} />}
        </div>
        <TastoRisponde nome={collegato.nome} onApri={() => onResponsabile!(collegato.id)} />
      </div>
    );
  }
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

/** "Risponde a: Nome Cognome", che apre il profilo del responsabile. */
export function TastoRisponde({ nome, onApri }: { nome: string; onApri: () => void }) {
  return (
    <button type="button" className="risponde" onClick={onApri} aria-label={`Risponde a ${nome}. Apri il profilo`}>
      Risponde a: <span className="collegato">{nome}</span>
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

function Contenuto({ c, collegato }: { c: ContenutoRiga; collegato: boolean }) {
  switch (c.tipo) {
    case 'nome':
      return (
        <>
          <span className="nome">
            {nomeCompleto(c.voce.persona)}{' '}
            {c.voce.incarico.qualifica && <><span className="qualifica">· {c.voce.incarico.qualifica}</span>{' '}</>}
            <EtichettaAttendibilita attendibilita={c.voce.incarico.attendibilita} />
          </span>
          {c.voce.dettagli?.dicitura && <span className="dettaglio ufficiale">{c.voce.dettagli.dicitura}</span>}
          {c.voce.inCaricoDal && <span className="dettaglio">In carica dal {dataEstesa(c.voce.inCaricoDal)}</span>}
          {c.voce.dettagli?.area && <span className="dettaglio">Segue: {c.voce.dettagli.area.join(', ')}</span>}
          {c.voce.dettagli?.responsabile && !collegato && (
            <span className="dettaglio">Risponde a: {c.voce.dettagli.responsabile.nome}</span>
          )}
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

function testoAccessibile(c: ContenutoRiga, collegato: boolean): string {
  switch (c.tipo) {
    case 'nome': {
      const d = c.voce.dettagli;
      return [
        nomeCompleto(c.voce.persona), c.voce.incarico.qualifica, d?.dicitura, d?.area && `Segue: ${d.area.join(', ')}`,
        !collegato && d?.responsabile && `Risponde a: ${d.responsabile.nome}`,
      ].filter(Boolean).join(', ');
    }
    case 'discordanti': return `fonti discordanti tra ${c.voci.map((v) => nomeCompleto(v.persona)).join(' e ')}`;
    case 'vacante': return 'vacante';
  }
}
