import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClassificaGirone } from '../data/DataService';
import { useClassifica, useSchedaClub } from '../data/dati';
import { memoria } from '../store/archivio';
import { ROTTE, useStatoNav, type StatoNav } from './navigazione';

/**
 * Passaggio "lista → scheda".
 * La lista (Esplora) apre la scheda passando la sequenza dei club nell'ordine di classifica;
 * la scheda la usa per swipe e frecce ‹ › e per l'indicatore "3 di 18 · Serie D Girone A".
 * Tornando alla lista, il club su cui si è arrivati sfogliando si può evidenziare.
 */

/** Da quale lista si arriva alla scheda. */
export interface Provenienza {
  /** Id dei club nell'ordine della lista. */
  sequenza: string[];
  /** "Serie D Girone A". */
  etichetta: string;
  /** Identifica la lista (competizione e girone). */
  chiaveLista: string;
}

export function chiaveListaDi(competizioneId: string, gironeId?: string): string {
  return `${competizioneId}|${gironeId ?? ''}`;
}

/** La provenienza di una classifica: club in ordine di posizione. */
export function provenienzaDaClassifica(k: ClassificaGirone): Provenienza {
  return {
    sequenza: k.righe.map((r) => r.club.id),
    etichetta: k.etichetta,
    chiaveLista: chiaveListaDi(k.competizione.id, k.girone?.id),
  };
}

export interface PosizioneInSequenza {
  /** Da 0. -1 se il club non è nella sequenza. */
  indice: number;
  totale: number;
  precedente?: string;
  successivo?: string;
}

/** Dove sta un club nella sequenza, e chi c'è prima e dopo (nessun giro: il primo non ha precedente). */
export function posizioneIn(sequenza: string[], clubId: string): PosizioneInSequenza {
  const indice = sequenza.indexOf(clubId);
  return {
    indice,
    totale: sequenza.length,
    precedente: indice > 0 ? sequenza[indice - 1] : undefined,
    successivo: indice >= 0 && indice < sequenza.length - 1 ? sequenza[indice + 1] : undefined,
  };
}

/** Apre la scheda di un club ricordando la lista di provenienza. */
export function useApriClub() {
  const navigate = useNavigate();
  return useCallback((clubId: string, da: Provenienza) => {
    const sequenza = da.sequenza.includes(clubId) ? da.sequenza : [clubId, ...da.sequenza];
    navigate(ROTTE.club(clubId), { state: { ...da, sequenza } satisfies StatoNav });
  }, [navigate]);
}

/**
 * Nella scheda: la sequenza da sfogliare e come spostarsi.
 * Se si arriva senza lista (link diretto o pagina ricaricata) usa la classifica del girone del club.
 */
export function useSequenzaClub(clubId: string) {
  const stato = useStatoNav();
  const navigate = useNavigate();
  const daStato = stato.sequenza?.includes(clubId) ? stato : undefined;

  // Ripiego: classifica del girone del club (si legge solo se serve).
  const scheda = useSchedaClub(daStato ? null : clubId);
  const classifica = useClassifica(daStato || !scheda ? null : scheda.competizione.id, scheda?.girone?.id);

  const provenienza: Provenienza = useMemo(() => {
    if (daStato) return { sequenza: daStato.sequenza!, etichetta: daStato.etichetta ?? '', chiaveLista: daStato.chiaveLista ?? '' };
    if (classifica) {
      const p = provenienzaDaClassifica(classifica);
      if (p.sequenza.includes(clubId)) return p;
    }
    return { sequenza: [clubId], etichetta: scheda?.etichetta ?? '', chiaveLista: '' };
  }, [daStato, classifica, scheda, clubId]);

  const posizione = posizioneIn(provenienza.sequenza, clubId);

  /** Passa a un altro club della sequenza, sostituendo la pagina (Indietro torna alla lista, non al club prima). */
  const vaiA = useCallback((altro: string) => {
    ricordaClubSfogliato(provenienza.chiaveLista, altro);
    navigate(ROTTE.club(altro), {
      replace: true,
      state: { ...stato, ...provenienza, pannello: undefined } satisfies StatoNav,
    });
  }, [navigate, stato, provenienza]);

  return { ...provenienza, ...posizione, vaiA };
}

const CHIAVE_SFOGLIATO = 'club-sfogliato';

/** La scheda segna il club su cui si è arrivati sfogliando. */
export function ricordaClubSfogliato(chiaveLista: string, clubId: string) {
  memoria.set(CHIAVE_SFOGLIATO, { chiaveLista, clubId });
}

/** La lista, al ritorno, chiede quale club evidenziare (una volta sola). */
export function prendiClubSfogliato(chiaveLista: string): string | undefined {
  const v = memoria.get(CHIAVE_SFOGLIATO) as { chiaveLista: string; clubId: string } | undefined;
  if (!v) return undefined;
  memoria.delete(CHIAVE_SFOGLIATO);
  return v.chiaveLista === chiaveLista ? v.clubId : undefined;
}
