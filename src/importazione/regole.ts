// Le regole che una Proposta di cambio deve rispettare prima di entrare in coda, da qualunque parte arrivi:
// le usano l'import da file (anteprima.ts) e l'inserimento a mano (src/manuale/). Sono le stesse che la funzione
// di approvazione ricontrolla sul database.
import type { ContenutoProposta, FonteProposta, PersonaProposta, Proposta } from '../coda/tipi';
import type { RigheTabelle, Tabelle } from '../data/supabase/righe';
import { nomeRuolo } from '../domain/etichette';
import { stagioneDellaData } from '../domain/stagioni';
import { chiaveNome } from './riconoscimento';
import { chiave, indirizzoDiContatto } from './testo';

type Incarico = RigheTabelle['incarichi'];
type Ruolo = RigheTabelle['ruoli'];

/** Il nome del ruolo come si legge in quel club («Allenatore Primavera»). */
export function nomeRuoloNelClub(t: Tabelle, stagione: string, ruolo: Ruolo, clubId: string): string {
  const p = t.partecipazioni.find((x) => x.club_id === clubId && x.stagione === stagione);
  const c = p && t.competizioni.find((x) => x.id === p.competizione_id);
  return nomeRuolo(ruolo, c && { squadraGiovanilePrincipale: c.squadra_giovanile_principale });
}

// ---------------------------------------------------------------------------
// Fonte
// ---------------------------------------------------------------------------

export const NOME_CONFERMA_INTERNA = 'Conferma interna del team';

/** `https://…` con un dominio; senza nome utente o password. */
export function indirizzo(testo: string): URL | undefined {
  try {
    const url = new URL(testo);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !url.username && !url.password ? url : undefined;
  } catch {
    return undefined;
  }
}

export type EsitoFonte =
  | { fonte: FonteProposta }
  /** `recapito`: l'indirizzo serve a scrivere a qualcuno (ADR 0002). */
  | { problema: string; recapito?: true };

/**
 * La Fonte di una proposta dal tipo e dall'indirizzo scritto. Senza indirizzo vale solo la Conferma interna
 * (chi chiama controlla che ci sia). Senza un nome: quello del sito, o «Conferma interna del team».
 */
export function preparaFonte(tipo: FonteProposta['tipo'], collegamento: string, nome?: string): EsitoFonte {
  const url = collegamento ? indirizzo(collegamento) : undefined;
  if (url && indirizzoDiContatto(url)) {
    return { problema: 'La fonte è un indirizzo per scrivere a qualcuno, non una pagina.', recapito: true };
  }
  if (collegamento && !url) return { problema: 'La fonte non è un indirizzo web completo (https://…).' };
  return {
    fonte: {
      tipo,
      nome: nome || (tipo === 'conferma-interna' ? NOME_CONFERMA_INTERNA : url!.hostname.replace(/^www\./, '')),
      ...(url ? { url: collegamento } : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// Persona e ruolo
// ---------------------------------------------------------------------------

export const piuNomi = (nome: string) => /[/;,&+]/.test(nome);
export const PIU_NOMI = 'Più nomi nella stessa cella: serve una riga per persona.';

/** Gli incarichi ancora aperti nella stagione (o dopo): i titolari. */
export const inCarica = (incarichi: Incarico[], stagione: string): Incarico[] =>
  incarichi.filter((i) => !i.fine && (i.alla === null || i.alla >= stagione));

/** Come la funzione di approvazione: un ruolo singolo con un titolare non si riempie. */
export function occupante(incarichiDelPosto: Incarico[], ruolo: Ruolo, dalla: string): Incarico | undefined {
  return ruolo.multiplo ? undefined : inCarica(incarichiDelPosto, dalla)[0];
}

/** Vero se in quel club c'è qualcuno in carica con quel nome e cognome («Nome Cognome»). */
export function nomeInCarica(t: Tabelle, stagione: string, clubId: string, nome: string): boolean {
  const inClub = new Set(inCarica(t.incarichi.filter((i) => i.club_id === clubId), stagione).map((i) => i.persona_id));
  return t.persone.some((p) => inClub.has(p.id) && chiave(`${p.nome} ${p.cognome}`) === chiave(nome));
}
export const RESPONSABILE_NON_TROVATO = (nome: string) =>
  `Non trovo «${nome}» tra le persone di questo club: per ora si vedrà il nome, senza collegamento.`;

// ---------------------------------------------------------------------------
// Date
// ---------------------------------------------------------------------------

/** Da quale stagione parte un nuovo incarico. Senza data: quella corrente (la data non si inventa). */
export function stagioneDiInizio(dal: string | undefined, stagione: string): { dalla: string } | { problema: string } {
  if (dal && stagioneDellaData(dal)! > stagione) return { problema: `La data «Dal» viene dopo la stagione ${stagione}.` };
  return { dalla: dal ? stagioneDellaData(dal)! : stagione };
}

/** La data «dal» di un Vacante: nella stagione corrente e non prima dell'inizio di chi lascia. */
export function problemaDataVacante(
  dal: string | undefined, stagione: string, lascia: Incarico | undefined, nomeDiChiLascia: string,
): string | undefined {
  if (dal && stagioneDellaData(dal) !== stagione) return `La data «Dal» non cade nella stagione ${stagione}.`;
  if (lascia?.inizio && dal && dal < lascia.inizio) return `«Dal» viene prima dell’inizio di ${nomeDiChiLascia}.`;
  return undefined;
}

export const vaDAccordoConIncarico = (incarico: Incarico, al: string): boolean => {
  const alla = stagioneDellaData(al)!;
  return !((incarico.inizio && al < incarico.inizio) || alla < incarico.dalla || (incarico.alla !== null && incarico.alla < alla));
};

// ---------------------------------------------------------------------------
// Confronto tra proposte
// ---------------------------------------------------------------------------

export type Nomi = (id: string) => { nome: string; cognome: string } | undefined;

function nomeDi(p: PersonaProposta, nomi: Nomi): string {
  const persona = 'id' in p ? nomi(p.id) : p;
  return persona ? chiaveNome(persona) : '';
}

/** La stessa persona: per id se entrambe lo hanno, altrimenti per nome e cognome. */
export function stessaPersona(a: PersonaProposta, b: PersonaProposta, nomi: Nomi): boolean {
  return 'id' in a && 'id' in b ? a.id === b.id : nomeDi(a, nomi) === nomeDi(b, nomi);
}

/** La stessa proposta, qualunque sia la fonte o l'attendibilità. */
export function stessaProposta(a: ContenutoProposta, b: ContenutoProposta, nomi: Nomi): boolean {
  if (a.tipo === 'nuovo-incarico' && b.tipo === 'nuovo-incarico') {
    return a.dopo.clubId === b.dopo.clubId && a.dopo.ruoloId === b.dopo.ruoloId &&
      (a.dopo.qualifica ?? '') === (b.dopo.qualifica ?? '') && stessaPersona(a.dopo.persona, b.dopo.persona, nomi);
  }
  if (a.tipo === 'uscita' && b.tipo === 'uscita') return a.prima.incaricoId === b.prima.incaricoId && a.dopo.fine === b.dopo.fine;
  if (a.tipo === 'ruolo-vacante' && b.tipo === 'ruolo-vacante') {
    return a.dopo.clubId === b.dopo.clubId && a.dopo.ruoloId === b.dopo.ruoloId && a.dopo.stagione === b.dopo.stagione;
  }
  if (a.tipo === 'cambio-ruolo' && b.tipo === 'cambio-ruolo') {
    return a.prima.incaricoId === b.prima.incaricoId && a.dopo.ruoloId === b.dopo.ruoloId;
  }
  return false;
}

/** Il posto che una proposta riempie (un nome o un Vacante in un ruolo di un club). */
export function posto(c: ContenutoProposta, incarico: (id: string) => Incarico | undefined): string | undefined {
  if (c.tipo === 'nuovo-incarico' || c.tipo === 'ruolo-vacante') return `${c.dopo.clubId}|${c.dopo.ruoloId}`;
  if (c.tipo === 'cambio-ruolo') {
    const i = incarico(c.prima.incaricoId);
    return i && `${i.club_id}|${c.dopo.ruoloId}`;
  }
  return undefined;
}

/** In un ruolo multiplo i nomi convivono; un Vacante no. */
export const siContendono = (a: ContenutoProposta, b: ContenutoProposta, ruolo: Ruolo): boolean =>
  !ruolo.multiplo || a.tipo === 'ruolo-vacante' || b.tipo === 'ruolo-vacante';

/** Il contenuto delle proposte ancora in attesa. */
export const contenutiInAttesa = (proposte: Proposta[]): ContenutoProposta[] =>
  proposte.flatMap((p) => (p.stato === 'in-attesa' && p.contenuto ? [p.contenuto] : []));

/** C'è già la sua uscita in coda (o nel file), ma con un'altra data. */
export const haGiaUnUscita = (c: ContenutoProposta, altre: ContenutoProposta[]): boolean =>
  c.tipo === 'uscita' && altre.some((p) => p.tipo === 'uscita' && p.prima.incaricoId === c.prima.incaricoId);
export const USCITA_CON_ALTRA_DATA = 'In coda c’è già la sua uscita, con un’altra data: decidila prima.';

export const contesoInCoda = (
  c: ContenutoProposta, ruolo: Ruolo, inAttesa: ContenutoProposta[], incarico: (id: string) => Incarico | undefined,
): boolean => {
  const suo = posto(c, incarico);
  return suo !== undefined && inAttesa.some((p) => posto(p, incarico) === suo && siContendono(c, p, ruolo));
};
export const POSTO_CONTESO_IN_CODA = 'In coda c’è già un’altra proposta per questo ruolo: decidila prima.';

export const GIA_IN_CODA = 'È già in coda.';

/** Le persone nuove già proposte in coda (nome e cognome): all'approvazione ogni proposta ne creerebbe un'altra. */
export const nomiNuoviInCoda = (inAttesa: ContenutoProposta[]): Set<string> => new Set(inAttesa.flatMap((p) =>
  (p.tipo === 'nuovo-incarico' && !('id' in p.dopo.persona) ? [chiaveNome(p.dopo.persona)] : [])));

/**
 * Se per lo stesso incarico c'è anche un'uscita, lo chiude l'uscita, con la sua data: il Vacante non lo indica più.
 * Dà l'uscita che lo fa togliere, se c'è.
 */
export function uscitaCheChiude(c: ContenutoProposta, altre: ContenutoProposta[]): ContenutoProposta | undefined {
  if (c.tipo !== 'ruolo-vacante' || !c.prima.incaricoId) return undefined;
  const uscita = altre.find((u) => u.tipo === 'uscita' && u.prima.incaricoId === c.prima.incaricoId);
  return uscita && uscita.tipo === 'uscita' && uscita.dopo.fine !== c.dopo.dal ? uscita : undefined;
}
