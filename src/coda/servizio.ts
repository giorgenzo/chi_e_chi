// Il servizio della coda: ciò che la schermata chiede, senza sapere se i dati stanno in memoria (test) o su Supabase.
import type { Tabelle } from '../data/supabase/righe';
import type { Attendibilita, Persona } from '../domain/types';
import type { Proposta, PropostaNuova } from './tipi';

/** Nomi di persone, club e ruoli, e gli incarichi che le proposte citano: la schermata mostra nomi, non id. */
export interface Riferimenti {
  persona(id: string): Pick<Persona, 'nome' | 'cognome'> | undefined;
  club(id: string): { nome: string } | undefined;
  /** Il nome del ruolo come sta nel catalogo («Allenatore {squadraGiovanile}» compreso). */
  ruolo(id: string): { nome: string } | undefined;
  incarico(id: string): { personaId: string; clubId: string; ruoloId: string; qualifica?: string } | undefined;
}

export interface DatiCoda {
  /** Dalla più recente. */
  proposte: Proposta[];
  riferimenti: Riferimenti;
  /** Chi sta guardando: serve a dire «creata da te». */
  utenteId?: string;
}

export interface ServizioCoda {
  leggi(): Promise<DatiCoda>;
  /** Quante proposte aspettano una decisione (il numero sull'ingresso). */
  inAttesa(): Promise<number>;
  /** Scrive nel catalogo e segna la proposta approvata. Può fallire con un `ErroreCoda`. */
  approva(id: string, nota?: string): Promise<void>;
  /** Segna la proposta scartata: nel catalogo non entra niente. */
  scarta(id: string, nota?: string): Promise<void>;
  /** L'Admin sceglie l'attendibilità di una proposta «Da verificare». */
  confermaAttendibilita(id: string, attendibilita: Attendibilita): Promise<void>;
  /** Scrive Proposte in attesa con una sola richiesta: entrano tutte o nessuna. Nel catalogo non entra niente. */
  inserisci(proposte: PropostaNuova[]): Promise<void>;
  /** Il catalogo e la coda come sono adesso: servono all'anteprima dell'import. */
  perImport(): Promise<{ tabelle: Tabelle; proposte: Proposta[] }>;
}

/** Riferimenti da elenchi in memoria. */
export function creaRiferimenti(d: {
  persone: Pick<Persona, 'id' | 'nome' | 'cognome'>[];
  club: { id: string; nome: string }[];
  ruoli: { id: string; nome: string }[];
  incarichi: { id: string; personaId: string; clubId: string; ruoloId: string; qualifica?: string }[];
}): Riferimenti {
  const persone = new Map(d.persone.map((p) => [p.id, p]));
  const club = new Map(d.club.map((c) => [c.id, c]));
  const ruoli = new Map(d.ruoli.map((r) => [r.id, r]));
  const incarichi = new Map(d.incarichi.map((i) => [i.id, i]));
  return {
    persona: (id) => persone.get(id),
    club: (id) => club.get(id),
    ruolo: (id) => ruoli.get(id),
    incarico: (id) => incarichi.get(id),
  };
}
