// La coda su Supabase. Letture e scarto passano dalle regole RLS (solo Admin attivi, con 2FA); l'approvazione
// chiama la funzione `approva_proposta`, che è l'unica a scrivere nel catalogo. Il client non scrive mai nel catalogo.
import type { Attendibilita } from '../domain/types';
import { daErrorePostgrest, ErroreCoda } from './errori';
import { leggiProposta } from './contenuto';
import type { Interrogazione } from '../data/supabase/lettura';
import { leggiTabella, leggiTutto, type ClientLettura } from '../data/supabase/lettura';
import { creaRiferimenti, type DatiCoda, type ServizioCoda } from './servizio';
import type { PropostaNuova, RigaProposta } from './tipi';

interface ErroreRisposta {
  message: string;
  details?: string | null;
  code?: string;
}

interface RispostaScrittura {
  data: unknown[] | null;
  error: ErroreRisposta | null;
}

/** Un aggiornamento con i suoi filtri: `select` in fondo dice quali righe sono state toccate. */
export interface Aggiornamento {
  eq(colonna: string, valore: string): Aggiornamento;
  select(colonne: string): PromiseLike<RispostaScrittura>;
}

export interface InterrogazioneCoda extends Interrogazione {
  eq(colonna: string, valore: string): InterrogazioneCoda;
}

/** La sola parte del client Supabase che la coda usa. */
export interface ClienteCoda extends ClientLettura {
  from(tabella: string): {
    select(colonne: '*', opzioni: { count: 'exact' }): InterrogazioneCoda;
    update(valori: Record<string, unknown>): Aggiornamento;
    insert(righe: Record<string, unknown>[]): PromiseLike<{ error: ErroreRisposta | null }>;
  };
  rpc(nome: string, argomenti: Record<string, unknown>): PromiseLike<{ data: unknown; error: ErroreRisposta | null }>;
  auth: { getSession(): PromiseLike<{ data: { session: { user: { id: string } } | null } | null }> };
}

const PAGINA = 1000;

export class CodaSupabase implements ServizioCoda {
  private organizzazione?: Promise<string>;

  constructor(private readonly client: ClienteCoda) {}

  /** L'organizzazione dell'utente (una sola, ADR 0004): senza, il database non dà niente. */
  private org(): Promise<string> {
    this.organizzazione ??= leggiTabella(this.client, 'organizzazioni').then((righe) => {
      if (righe.length !== 1) throw new ErroreCoda('non-autorizzato');
      return righe[0].id;
    }).catch((errore: unknown) => {
      this.organizzazione = undefined; // un'apertura fallita (rete) si ritenta
      throw errore instanceof ErroreCoda ? errore : daErrorePostgrest({ message: String((errore as Error)?.message ?? errore) });
    });
    return this.organizzazione;
  }

  private async righeProposte(): Promise<RigaProposta[]> {
    const righe: RigaProposta[] = [];
    for (;;) {
      const { data, error, count } = await this.client.from('proposte').select('*', { count: 'exact' })
        .order('creata_il').order('id').range(righe.length, righe.length + PAGINA - 1);
      if (error) throw daErrorePostgrest(error);
      if (!data || count === null) throw new ErroreCoda('sconosciuto');
      righe.push(...(data as RigaProposta[]));
      if (righe.length >= count || data.length === 0) return righe;
    }
  }

  async leggi(): Promise<DatiCoda> {
    try {
      await this.org();
      const [righe, persone, club, ruoli, incarichi, sessione] = await Promise.all([
        this.righeProposte(),
        leggiTabella(this.client, 'persone'),
        leggiTabella(this.client, 'club'),
        leggiTabella(this.client, 'ruoli'),
        leggiTabella(this.client, 'incarichi'),
        this.client.auth.getSession(),
      ]);
      return {
        proposte: righe.map(leggiProposta).sort((a, b) => b.creataIl.localeCompare(a.creataIl)),
        riferimenti: creaRiferimenti({
          persone,
          club,
          ruoli,
          incarichi: incarichi.map((i) => ({
            id: i.id, personaId: i.persona_id, clubId: i.club_id, ruoloId: i.ruolo_id,
            ...(i.qualifica ? { qualifica: i.qualifica } : {}),
          })),
        }),
        utenteId: sessione.data?.session?.user.id,
      };
    } catch (errore) {
      throw errore instanceof ErroreCoda ? errore : daErrorePostgrest({ message: String((errore as Error)?.message ?? errore) });
    }
  }

  async inAttesa(): Promise<number> {
    try {
      await this.org();
      const { error, count } = await this.client.from('proposte').select('*', { count: 'exact' })
        .eq('stato', 'in-attesa').order('id').range(0, 0);
      if (error) throw daErrorePostgrest(error);
      return count ?? 0;
    } catch (errore) {
      throw errore instanceof ErroreCoda ? errore : daErrorePostgrest({ message: String((errore as Error)?.message ?? errore) });
    }
  }

  async approva(id: string, nota?: string): Promise<void> {
    const organizzazione = await this.org();
    const { error } = await this.client.rpc('approva_proposta', {
      p_organizzazione: organizzazione, p_id: id, p_nota: nota?.trim() || null,
    });
    if (error) throw daErrorePostgrest(error);
  }

  /** Le regole RLS lasciano modificare solo le proposte in attesa: se non ne tocca nessuna, qualcuno ha già deciso. */
  private async aggiorna(id: string, valori: Record<string, unknown>): Promise<void> {
    const organizzazione = await this.org();
    const { data, error } = await this.client.from('proposte').update(valori)
      .eq('organizzazione_id', organizzazione).eq('id', id).eq('stato', 'in-attesa').select('id');
    if (error) throw daErrorePostgrest(error);
    if (!data || data.length === 0) throw new ErroreCoda('non-in-attesa');
  }

  async scarta(id: string, nota?: string): Promise<void> {
    await this.aggiorna(id, { stato: 'scartata', ...(nota?.trim() ? { nota: nota.trim() } : {}) });
  }

  async confermaAttendibilita(id: string, attendibilita: Attendibilita): Promise<void> {
    await this.aggiorna(id, { attendibilita });
  }

  /** Un solo `insert`: il database lo esegue per intero o per niente. Chi e quando li mette il database. */
  async inserisci(proposte: PropostaNuova[]): Promise<void> {
    const organizzazione = await this.org();
    const { error } = await this.client.from('proposte').insert(proposte.map((p) => ({
      organizzazione_id: organizzazione,
      tipo: p.contenuto.tipo,
      contenuto: p.contenuto,
      fonte: p.fonte,
      attendibilita: p.attendibilita,
      nota: p.nota?.trim() || null,
    })));
    if (error) throw daErrorePostgrest(error);
  }

  async perImport() {
    try {
      await this.org();
      const [tabelle, righe] = await Promise.all([leggiTutto(this.client), this.righeProposte()]);
      return { tabelle, proposte: righe.map(leggiProposta) };
    } catch (errore) {
      throw errore instanceof ErroreCoda ? errore : daErrorePostgrest({ message: String((errore as Error)?.message ?? errore) });
    }
  }
}
