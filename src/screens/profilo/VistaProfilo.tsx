// Il Profilo persona disegnato dai soli dati (niente rotte né cronologia): così i test lo provano senza browser.
// Le righe sono costruite da funzioni semplici, non da componenti: i test ne trovano i tasti senza disegnare.
import type { ReactNode } from 'react';
import { EtichettaAttendibilita } from '../../components/EtichettaAttendibilita';
import { IconaAvanti } from '../../components/Icone';
import { TastoRisponde } from '../../components/RigaPersona';
import type { ProfiloPersona, RiferimentoFonte } from '../../data/DataService';
import { nomeCompleto } from '../../domain/etichette';
import type { VoceCarriera, VoceStorico } from '../../domain/profilo';
import type { Attendibilita, Club, ProfiloProfessionale } from '../../domain/types';
import { testoCollegati, testoData, testoSituazione, testoStagioni } from './logica';

export interface AzioniProfilo {
  onFonte: (rif: RiferimentoFonte[]) => void;
  /** Scheda del club: solo per i club della demo. */
  onClub: (clubId: string) => void;
  /** Profilo del responsabile ("Risponde a"), quando è una persona dell'app. */
  onPersona: (personaId: string) => void;
  onRete: () => void;
  onConfronta: () => void;
}

/**
 * Intestazione, Incarico attuale, Storico, Carriera da calciatore, anteprima della Rete e "Confronta con…".
 * Una sezione senza dati non compare. Ogni voce apre il pannello Fonte.
 */
export function CorpoProfilo({ p, onFonte, onClub, onPersona, onRete, onConfronta }: { p: ProfiloPersona } & AzioniProfilo) {
  const situazione = testoSituazione(p);
  const inTesta = p.attuale ?? p.ultimo;
  const azioni = { onFonte, onClub, onPersona };
  return (
    <>
      <div className="profilo-testa">
        <h1 className="titolo">{nomeCompleto(p.persona)}</h1>
        {inTesta && (
          <p className="profilo-situazione">
            {situazione}{' '}
            <EtichettaAttendibilita attendibilita={inTesta.attendibilita} />
          </p>
        )}
        {p.persona.profili?.map(profiloProfessionale)}
      </div>

      {p.attuale && sezione('Incarico attuale', [rigaIncarico(p.attuale, azioni)])}
      {p.storico.length > 0 && sezione('Storico', p.storico.map((v) => rigaIncarico(v, azioni)))}
      {p.carriera.length > 0 && sezione('Carriera da calciatore', p.carriera.map((v) => rigaCarriera(v, azioni)))}

      {p.rete.totale > 0 && sezione('Rete', [
        <button key="rete" type="button" className="riga tocco profilo-rete" onClick={onRete}>
          <span className="corpo">
            <span className="nome">{testoCollegati(p.rete.totale)}</span>
            <span className="dettaglio">
              {p.rete.anteprima.map((c) => nomeCompleto(c.persona)).join(', ')}
              {p.rete.totale > p.rete.anteprima.length ? '…' : ''}
            </span>
          </span>
          <IconaAvanti />
        </button>,
      ])}

      <button type="button" className="tasto-contorno tocco profilo-confronta" onClick={onConfronta}>
        Confronta con…
      </button>
    </>
  );
}

function sezione(titolo: string, righe: ReactNode[]) {
  return (
    <section aria-label={titolo}>
      <h2 className="etichetta sezione">{titolo}</h2>
      <div className="blocco">{righe}</div>
    </section>
  );
}

function rigaIncarico(v: VoceStorico, azioni: Pick<AzioniProfilo, 'onFonte' | 'onClub' | 'onPersona'>) {
  return riga({
    ...azioni,
    rif: v.rif,
    club: v.club,
    inDemo: v.inDemo,
    ruolo: v.ruolo,
    qualifica: v.qualifica,
    attendibilita: v.attendibilita,
    ufficiale: v.dettagli?.dicitura,
    responsabile: v.dettagli?.responsabile,
    dettagli: [
      testoStagioni(v), testoData(v), v.dettagli?.area && `Segue: ${v.dettagli.area.join(', ')}`,
    ],
  });
}

function rigaCarriera(v: VoceCarriera, azioni: Pick<AzioniProfilo, 'onFonte' | 'onClub' | 'onPersona'>) {
  return riga({
    ...azioni,
    rif: v.rif,
    club: v.club,
    inDemo: v.inDemo,
    attendibilita: v.attendibilita,
    dettagli: [testoStagioni(v)],
  });
}

/**
 * Una voce: ruolo sopra, club, stagioni. Il tocco apre la Fonte. Un club della demo ha accanto
 * il tasto per la sua scheda (due tasti affiancati, mai uno dentro l'altro); gli altri sono solo testo.
 */
function riga({
  rif, club, inDemo, ruolo, qualifica, ufficiale, responsabile, attendibilita, dettagli, onFonte, onClub, onPersona,
}: {
  rif: RiferimentoFonte;
  club: Club;
  inDemo: boolean;
  ruolo?: string;
  qualifica?: string;
  /** Qualifica ufficiale, sotto il nome. */
  ufficiale?: string;
  responsabile?: { nome: string; personaId?: string };
  attendibilita: Attendibilita;
  dettagli: (string | undefined)[];
} & Pick<AzioniProfilo, 'onFonte' | 'onClub' | 'onPersona'>) {
  const collegato = responsabile?.personaId;
  const visibili = [...dettagli, responsabile && !collegato ? `Risponde a: ${responsabile.nome}` : undefined]
    .filter((d): d is string => !!d);
  const etichetta = `${[ruolo, club.nome, qualifica, ufficiale, ...visibili].filter(Boolean).join(', ')}. Apri la fonte`;
  const corpo = (
    <span className="corpo">
      {ruolo && <span className="ruolo">{ruolo}</span>}
      <span className="nome">
        {club.nome}{' '}
        {qualifica && <><span className="qualifica">· {qualifica}</span>{' '}</>}
        <EtichettaAttendibilita attendibilita={attendibilita} />
      </span>
      {ufficiale && <span className="dettaglio ufficiale">{ufficiale}</span>}
      {visibili.map((d) => <span key={d} className="dettaglio numero">{d}</span>)}
    </span>
  );
  const apriFonte = () => onFonte([rif]);
  const apri = <button type="button" className="apri" onClick={apriFonte} aria-label={etichetta}>{corpo}</button>;
  const scheda = inDemo && (
    <button type="button" className="tasto-icona tocco profilo-club" onClick={() => onClub(club.id)}
      aria-label={`Apri la scheda di ${club.nome}`}>
      <IconaAvanti />
    </button>
  );

  if (collegato) {
    return (
      <div key={rif.id} className="riga con-risponde">
        <div className="sopra">{apri}{scheda}</div>
        <TastoRisponde nome={responsabile!.nome} onApri={() => onPersona(collegato)} />
      </div>
    );
  }
  if (!inDemo) {
    return (
      <button key={rif.id} type="button" className="riga tocco" onClick={apriFonte} aria-label={etichetta}>
        {corpo}
      </button>
    );
  }
  return (
    <div key={rif.id} className="riga con-altri">
      {apri}
      {scheda}
    </div>
  );
}

/** Profilo professionale: solo testo, non apribile (nella demo gli indirizzi sono inventati). */
function profiloProfessionale({ tipo }: ProfiloProfessionale) {
  return <div key={tipo} className="fonte-finta">{tipo}: link disponibile con i dati reali</div>;
}
