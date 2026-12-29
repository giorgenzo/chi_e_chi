// Parti della Scheda club che si disegnano solo dai dati (niente rotte né cronologia):
// così i test le provano con i dati della demo, senza browser.
import type { CSSProperties, HTMLAttributes } from 'react';
import { IconaAvanti, IconaIndietro } from '../../components/Icone';
import { RigaPersona, RigaPrecedente } from '../../components/RigaPersona';
import { Stemma } from '../../components/Stemma';
import type { RiferimentoFonte, SchedaClub } from '../../data/DataService';
import { ETICHETTA_AREA } from '../../domain/etichette';
import { postiDellaRiga, type PostoOrganigramma } from '../../domain/organigramma';
import type { Area } from '../../domain/types';
import { fonteDelPrecedente, righeDelPosto, type ContenutoRiga } from '../../lib/righeOrganigramma';
import { rigaInVista, testoAggiornato, testoClassifica, testoIndicatore, toccoSullaRiga } from './logica';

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

/** Le due cose che il tocco su una riga può aprire. */
interface Tocchi {
  onFonte: (rif: RiferimentoFonte[]) => void;
  onProfilo: (personaId: string) => void;
}

/** Cosa fa il tocco su una riga e come lo dice a chi usa il lettore di schermo. */
function tocco(c: ContenutoRiga, { onFonte, onProfilo }: Tocchi) {
  const t = toccoSullaRiga(c);
  return { apre: t.tipo, onApri: () => (t.tipo === 'profilo' ? onProfilo(t.personaId) : onFonte(t.rif)) };
}

/**
 * I ruoli di un'area che hanno dati (un nome o "Vacante"): una riga per ruolo, con l'indicatore se ci sono altre persone.
 * Se qualcuno ha lasciato il ruolo, sotto compare "Prima: …". Il tocco su un nome apre il Profilo;
 * "Vacante", Fonti discordanti e "Prima: …" aprono il pannello Fonte.
 * Un'area senza nessun ruolo con dati ha solo la riga "Nessun dato per questa sezione".
 */
export function RuoliArea({ area, posti, onFonte, onProfilo, onElenco }: Tocchi & {
  area: Area;
  posti: PostoOrganigramma[];
  onElenco: (posto: PostoOrganigramma) => void;
}) {
  return (
    <section className="blocco" role="tabpanel" id={`area-${area}`} aria-labelledby={`tab-${area}`}>
      {posti.length === 0 && <p className="riga nessun-dato">Nessun dato per questa sezione</p>}
      {posti.flatMap((posto) => {
        const { riga, altri, precedente } = rigaInVista(posto);
        const viste = [
          <RigaPersona key={posto.ruolo.id} ruolo={posto.etichetta} contenuto={riga}
            {...tocco(riga, { onFonte, onProfilo })} onResponsabile={onProfilo}
            altri={altri > 0 ? { quanti: altri, onApri: () => onElenco(posto) } : undefined} />,
        ];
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

/**
 * Contenuto del pannello con l'elenco completo di una riga: ogni persona con l'etichetta del suo ruolo
 * ("Presidente", "Patron"…). Il "Prima: …" della riga in vista sta già nella scheda; qui quello degli altri ruoli.
 */
export function ElencoPersone({ posto, onFonte, onProfilo }: Tocchi & { posto: PostoOrganigramma }) {
  return (
    <div className="blocco elenco-persone">
      {postiDellaRiga(posto).flatMap((p, n) => {
        const { precedente } = p;
        const viste = righeDelPosto(p).map((c, i) => (
          <RigaPersona key={`${p.ruolo.id}-${i}`} ruolo={p.etichetta} contenuto={c} {...tocco(c, { onFonte, onProfilo })}
            onResponsabile={onProfilo} />
        ));
        if (n > 0 && precedente) {
          viste.push(
            <RigaPrecedente key={`${p.ruolo.id}-prima`} ruolo={p.etichetta} voce={precedente}
              onApri={() => onFonte(fonteDelPrecedente(precedente))} />,
          );
        }
        return viste;
      })}
    </div>
  );
}

/** Il corpo della scheda, che si sfoglia con lo swipe: intestazione, frecce, tab e ruoli. */
export function CorpoScheda({ scheda, sfoglia, tab, ora, onTab, onPrecedente, onSuccessivo, onFonte, onProfilo, onElenco, className, style, gestori, accenno }: Tocchi & {
  scheda: SchedaClub;
  sfoglia: Sfoglia;
  tab: Area;
  ora?: Date;
  onTab: (a: Area) => void;
  onPrecedente: () => void;
  onSuccessivo: () => void;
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
        <RuoliArea area={area.area} posti={area.posti} onFonte={onFonte} onProfilo={onProfilo} onElenco={onElenco} />
      </div>
    </div>
  );
}
