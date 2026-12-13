// Logica della Scheda club (F2b), senza React: si prova nei test senza disegnare la schermata.
import type { RiferimentoFonte, RigaClassificaClub, SchedaClub } from '../../data/DataService';
import { postiDellaRiga, type PostoOrganigramma, type VoceIncarico } from '../../domain/organigramma';
import type { Area } from '../../domain/types';
import { tempoFa } from '../../lib/date';
import type { Pannello } from '../../lib/navigazione';
import { fontiDellaRiga, righeDelPosto, type ContenutoRiga } from '../../lib/righeOrganigramma';

/** La riga di un ruolo da mostrare nella scheda e quante persone restano nell'elenco completo. */
export interface RigaInVista {
  riga: ContenutoRiga;
  /** Persone in più, visibili solo nel pannello con l'elenco completo. 0 = nessun indicatore. */
  altri: number;
  /** Chi ha lasciato il ruolo nella stagione, per la riga "Prima: …" sotto le righe del ruolo. */
  precedente?: VoceIncarico;
}

/**
 * Ogni ruolo ha una riga sola: il titolare (o la prima persona; con Fonti discordanti i nomi in sospeso).
 * Le altre persone (altri scout e allenatori giovanili; co-presidenti e patron nella riga del Presidente)
 * si contano in `altri`.
 * Se qualcuno ha lasciato il ruolo nella stagione, c'è in più `precedente`.
 */
export function rigaInVista(posto: PostoOrganigramma): RigaInVista {
  const [riga, ...resto] = postiDellaRiga(posto).flatMap(righeDelPosto);
  return { riga, altri: resto.length, precedente: posto.precedente };
}

/** Cosa apre il tocco su una riga persona. */
export type Tocco =
  | { tipo: 'profilo'; personaId: string }
  | { tipo: 'fonte'; rif: RiferimentoFonte[] };

/**
 * Un nome apre il Profilo (V2). "Vacante" apre la sua fonte; con Fonti discordanti i nomi sono in sospeso,
 * quindi si aprono le due fonti e non un profilo.
 */
export function toccoSullaRiga(c: ContenutoRiga): Tocco {
  return c.tipo === 'nome'
    ? { tipo: 'profilo', personaId: c.voce.persona.id }
    : { tipo: 'fonte', rif: fontiDellaRiga(c) };
}

/** Il pannello con l'elenco completo di un ruolo con più persone. La chiave lega club e ruolo. */
export function pannelloElenco(clubId: string, ruoloId: string): Pannello {
  return { tipo: 'elenco', chiave: `${clubId}/${ruoloId}` };
}

/** Il ruolo di cui un pannello "elenco" mostra le persone, se è di questa scheda. */
export function postoDelPannello(scheda: SchedaClub, p: Pannello | undefined): { area: Area; posto: PostoOrganigramma } | undefined {
  if (p?.tipo !== 'elenco') return undefined;
  for (const { area, posti } of scheda.organigramma) {
    for (const posto of posti) {
      const e = pannelloElenco(scheda.club.id, posto.ruolo.id);
      if (e.tipo === 'elenco' && e.chiave === p.chiave) return { area, posto };
    }
  }
  return undefined;
}

/** "Aggiornato 3 giorni fa", "Aggiornato oggi", "Aggiornato il 12 mar". */
export function testoAggiornato(iso: string, ora = new Date()): string {
  const t = tempoFa(iso, ora);
  return /^(oggi|ieri)$|fa$/.test(t) ? `Aggiornato ${t}` : `Aggiornato il ${t}`;
}

/** "3° posto · 26 punti" (1 punto al singolare). */
export function testoClassifica(r: Pick<RigaClassificaClub, 'posizione' | 'punti'>): string {
  return `${r.posizione}° posto · ${r.punti} ${r.punti === 1 ? 'punto' : 'punti'}`;
}

/** Indicatore tra le frecce: "3 di 18 · Serie D Girone A". */
export function testoIndicatore(s: { indice: number; totale: number; etichetta: string }): string {
  return `${s.indice + 1} di ${s.totale}${s.etichetta ? ` · ${s.etichetta}` : ''}`;
}

/**
 * Indietro un passo alla volta: con un pannello aperto lo chiude,
 * altrimenti torna alla schermata precedente (Esplora).
 */
export function passoIndietro(aperto: Pannello | undefined): 'chiudi-pannello' | 'schermata-precedente' {
  return aperto ? 'chiudi-pannello' : 'schermata-precedente';
}

/** La tab da mostrare: quella salvata nella pagina, altrimenti Prima squadra. */
export function tabAttiva(tab: Area | undefined, scheda: SchedaClub): Area {
  return tab && scheda.organigramma.some((a) => a.area === tab) ? tab : scheda.organigramma[0]?.area ?? 'prima-squadra';
}
