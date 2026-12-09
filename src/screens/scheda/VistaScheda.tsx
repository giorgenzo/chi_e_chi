// Parti della Scheda club che si disegnano solo dai dati (niente rotte né cronologia):
// così i test le provano con i dati della demo, senza browser.
import type { CSSProperties, HTMLAttributes } from 'react';
import { IconaAvanti, IconaIndietro } from '../../components/Icone';
import { RigaPersona, RigaPrecedente } from '../../components/RigaPersona';
import { Stemma } from '../../components/Stemma';
import type { RiferimentoFonte, SchedaClub } from '../../data/DataService';
import { ETICHETTA_AREA } from '../../domain/etichette';
import type { PostoOrganigramma } from '../../domain/organigramma';
import type { Area } from '../../domain/types';
import { fontiDellaRiga, fonteDelPrecedente, righeDelPosto } from '../../lib/righeOrganigramma';
import { righeInVista, testoAggiornato, testoClassifica, testoIndicatore } from './logica';

/** Dove sta il club nella lista di provenienza (vedi `useSequenzaClub`). */
export interface Sfoglia {
  indice: number;
  totale: number;
  etichetta: string;
  precedente?: string;
  successivo?: string;
}

/** Intestazione: stemma, nome, competizione e girone, posizione e punti, "Aggiornato N giorni fa". */
export function TestaClub({ scheda, ora }: { scheda: SchedaClub; ora?: Date }) {
  return (
    <div className="scheda-testa">
      <Stemma club={scheda.club} size={56} />
      <div className="info">
        <h1 className="titolo">{scheda.club.nome}</h1>
        <div className="meta">{scheda.etichetta}</div>
        {scheda.classifica && <div className="meta numero">{testoClassifica(scheda.classifica)}</div>}
        {scheda.ultimaVerifica && <div className="meta">{testoAggiornato(scheda.ultimaVerifica, ora)}</div>}
      </div>
    </div>
  );
}

/** Frecce ‹ › con l'indicatore "3 di 18 · Serie D Girone A", nell'ordine di classifica. */
export function BarraSfoglia({ s, onPrecedente, onSuccessivo }: {
  s: Sfoglia; onPrecedente: () => void; onSuccessivo: () => void;
}) {
  if (s.totale < 2 || s.indice < 0) return null;
  return (
    <nav className="sfoglia" aria-label="Sfoglia i club">
      <button type="button" className="tasto-icona" aria-label="Club precedente" disabled={!s.precedente} onClick={onPrecedente}>
        <IconaIndietro />
      </button>
      <span className="posizione numero" aria-live="polite">{testoIndicatore(s)}</span>
      <button type="button" className="tasto-icona" aria-label="Club successivo" disabled={!s.successivo} onClick={onSuccessivo}>
        <IconaAvanti />
      </button>
    </nav>
  );
}

/** Tab Prima squadra | Settore giovanile: si cambiano solo toccandole (lo swipe cambia club). */
export function TabAree({ aree, attiva, onTab }: { aree: Area[]; attiva: Area; onTab: (a: Area) => void }) {
  return (
    <div className="tabs" role="tablist" aria-label="Area dell'organigramma">
      {aree.map((a) => (
        <button key={a} type="button" role="tab" id={`tab-${a}`} aria-controls={`area-${a}`}
          aria-selected={a === attiva} onClick={() => onTab(a)}>
          {ETICHETTA_AREA[a]}
        </button>
      ))}
    </div>
  );
}

/**
 * I ruoli di un'area, tutti, nei tre stati. Scouting: prime 2 persone, poi "+N".
 * Se qualcuno ha lasciato il ruolo, sotto compare "Prima: …". In V1 il tocco su una riga apre il pannello Fonte.
 */
export function RuoliArea({ area, posti, onFonte, onElenco }: {
  area: Area;
  posti: PostoOrganigramma[];
  onFonte: (rif: RiferimentoFonte[]) => void;
  onElenco: (posto: PostoOrganigramma) => void;
}) {
  return (
    <section className="blocco" role="tabpanel" id={`area-${area}`} aria-labelledby={`tab-${area}`}>
      {posti.flatMap((posto) => {
        const { righe, altri, precedente } = righeInVista(posto);
        const viste = righe.map((c, i) => (
          <RigaPersona key={`${posto.ruolo.id}-${i}`} ruolo={posto.etichetta} contenuto={c}
            onApri={c.tipo === 'non-trovato' ? undefined : () => onFonte(fontiDellaRiga(c))} />
        ));
        if (altri > 0) {
          viste.push(
            <button key={`${posto.ruolo.id}-altri`} type="button" className="riga tocco altri" onClick={() => onElenco(posto)}
              aria-label={`${posto.etichetta}: altre ${altri} persone. Apri l'elenco completo`}>
              <span className="corpo"><span className="piu">+{altri} {altri === 1 ? 'altro' : 'altri'}</span></span>
              <IconaAvanti size={20} />
            </button>,
          );
        }
        if (precedente) {
          viste.push(
            <RigaPrecedente key={`${posto.ruolo.id}-prima`} ruolo={posto.etichetta} voce={precedente}
              onApri={() => onFonte(fonteDelPrecedente(precedente))} />,
          );
        }
        return viste;
      })}
    </section>
  );
}

/** Contenuto del pannello con l'elenco completo di un ruolo multiplo (Scouting). */
export function ElencoPersone({ posto, onFonte }: { posto: PostoOrganigramma; onFonte: (rif: RiferimentoFonte[]) => void }) {
  return (
    <div className="blocco elenco-persone">
      {righeDelPosto(posto).map((c, i) => (
        <RigaPersona key={i} ruolo={posto.etichetta} contenuto={c} onApri={() => onFonte(fontiDellaRiga(c))} />
      ))}
    </div>
  );
}

/** Il corpo della scheda, che si sfoglia con lo swipe: intestazione, frecce, tab e ruoli. */
export function CorpoScheda({ scheda, sfoglia, tab, ora, onTab, onPrecedente, onSuccessivo, onFonte, onElenco, className, style, gestori, accenno }: {
  scheda: SchedaClub;
  sfoglia: Sfoglia;
  tab: Area;
  ora?: Date;
  onTab: (a: Area) => void;
  onPrecedente: () => void;
  onSuccessivo: () => void;
  onFonte: (rif: RiferimentoFonte[]) => void;
  onElenco: (posto: PostoOrganigramma) => void;
  className?: string;
  style?: CSSProperties;
  gestori?: HTMLAttributes<HTMLDivElement>;
  /** La prima volta la scheda accenna uno scivolamento laterale. */
  accenno?: boolean;
}) {
  const area = scheda.organigramma.find((a) => a.area === tab) ?? scheda.organigramma[0];
  return (
    <div className={`swipe-area scheda-corpo ${className ?? ''}`} style={style} {...gestori}>
      <div className={accenno ? 'accenno' : undefined}>
        <TestaClub scheda={scheda} ora={ora} />
        <BarraSfoglia s={sfoglia} onPrecedente={onPrecedente} onSuccessivo={onSuccessivo} />
        <TabAree aree={scheda.organigramma.map((a) => a.area)} attiva={area.area} onTab={onTab} />
        <RuoliArea area={area.area} posti={area.posti} onFonte={onFonte} onElenco={onElenco} />
      </div>
    </div>
  );
}
