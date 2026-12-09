// Logica della Scheda club (F2b), senza React: si prova nei test senza disegnare la schermata.
import type { RigaClassificaClub, SchedaClub } from '../../data/DataService';
import type { PostoOrganigramma, VoceIncarico } from '../../domain/organigramma';
import type { Area } from '../../domain/types';
import { tempoFa } from '../../lib/date';
import type { Pannello } from '../../lib/navigazione';
import { righeDelPosto, type ContenutoRiga } from '../../lib/righeOrganigramma';

/** Quante persone di un ruolo multiplo (Scouting) si vedono nella scheda prima del "+N". */
export const PERSONE_IN_VISTA = 2;

/** Le righe di un ruolo da mostrare nella scheda e quante restano nell'elenco completo ("+N"). */
export interface RigheInVista {
  righe: ContenutoRiga[];
  /** Persone in più, visibili solo nel pannello con l'elenco completo. 0 = nessun "+N". */
  altri: number;
  /** Chi ha lasciato il ruolo nella stagione, per la riga "Prima: …" sotto le righe del ruolo. */
  precedente?: VoceIncarico;
}

/**
 * Scouting: prime 2 persone, poi "+N". Gli altri ruoli (e gli stati Non trovato, Vacante,
 * Fonti discordanti) hanno sempre una riga sola e si mostrano interi.
 * Se qualcuno ha lasciato il ruolo nella stagione, c'è in più `precedente`.
 */
export function righeInVista(posto: PostoOrganigramma): RigheInVista {
  const tutte = righeDelPosto(posto);
  const { precedente } = posto;
  if (!posto.ruolo.multiplo || tutte.length <= PERSONE_IN_VISTA) return { righe: tutte, altri: 0, precedente };
  return { righe: tutte.slice(0, PERSONE_IN_VISTA), altri: tutte.length - PERSONE_IN_VISTA, precedente };
}

/** Il pannello con l'elenco completo di un ruolo multiplo. La chiave lega club e ruolo. */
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
