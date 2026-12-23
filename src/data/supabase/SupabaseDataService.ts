import type { FiltriNovita } from '../../domain/novita';
import type { FiltroRete } from '../../domain/rete';
import type { DataService, RiferimentoFonte } from '../DataService';
import { DemoDataService } from '../DemoDataService';
import { dataRiferimentoDi } from './dataRiferimento';
import { leggiTutto, type ClientLettura } from './lettura';
import { componiDaRighe } from './mappe';

/**
 * Servizio dati su Supabase: legge tutto una volta, ricompone la forma della demo e lascia il calcolo
 * (Novità, Rete, Confronto…) a `DemoDataService`. Portare i calcoli nel database è una scelta di v0.3b.
 * Se la lettura fallisce ogni richiesta riceve l'errore, e la successiva riprova da capo.
 * Dopo una modifica al catalogo si chiama `ricarica()`.
 */
export class SupabaseDataService implements DataService {
  private readonly apriClient: () => ClientLettura | Promise<ClientLettura>;
  private readonly adesso: () => Date;
  private pronto?: Promise<DemoDataService>;

  constructor(apriClient: () => ClientLettura | Promise<ClientLettura>, adesso: () => Date = () => new Date()) {
    this.apriClient = apriClient;
    this.adesso = adesso;
  }

  /**
   * Scarta ciò che è stato letto: la richiesta successiva rilegge il database da capo. Le richieste già partite
   * ricevono i dati di prima (la cache delle schermate li scarta con `invalidaDati`).
   */
  ricarica(): void {
    this.pronto = undefined;
  }

  private servizio(): Promise<DemoDataService> {
    if (!this.pronto) {
      const mia: Promise<DemoDataService> = this.carica().catch((errore: unknown) => {
        // Una lettura superata da `ricarica()` che fallisce non butta via quella nuova.
        if (this.pronto === mia) this.pronto = undefined;
        throw errore;
      });
      this.pronto = mia;
    }
    return this.pronto;
  }

  private async carica() {
    const tabelle = await leggiTutto(await this.apriClient());
    const [organizzazione] = tabelle.organizzazioni;
    return new DemoDataService(componiDaRighe(tabelle), () => dataRiferimentoDi(organizzazione, this.adesso()));
  }

  async paesi() {
    return (await this.servizio()).paesi();
  }

  async competizioni(paeseId: string) {
    return (await this.servizio()).competizioni(paeseId);
  }

  async classifica(competizioneId: string, gironeId?: string) {
    return (await this.servizio()).classifica(competizioneId, gironeId);
  }

  async clubDelGirone(competizioneId: string, gironeId?: string) {
    return (await this.servizio()).clubDelGirone(competizioneId, gironeId);
  }

  async schedaClub(clubId: string) {
    return (await this.servizio()).schedaClub(clubId);
  }

  async fonte(rif: RiferimentoFonte) {
    return (await this.servizio()).fonte(rif);
  }

  async dataRiferimento() {
    return (await this.servizio()).dataRiferimento();
  }

  async novita(filtri?: FiltriNovita) {
    return (await this.servizio()).novita(filtri);
  }

  async riepilogoSettimana(filtri?: FiltriNovita) {
    return (await this.servizio()).riepilogoSettimana(filtri);
  }

  async opzioniNovita(filtri?: FiltriNovita) {
    return (await this.servizio()).opzioniNovita(filtri);
  }

  async profilo(personaId: string) {
    return (await this.servizio()).profilo(personaId);
  }

  async cercaPersone(testo: string, opzioni?: { escludi?: string }) {
    return (await this.servizio()).cercaPersone(testo, opzioni);
  }

  async grafoRete(personaId: string) {
    return (await this.servizio()).grafoRete(personaId);
  }

  async rete(personaId: string, filtro?: FiltroRete) {
    return (await this.servizio()).rete(personaId, filtro);
  }

  async confronto(aId: string, bId: string) {
    return (await this.servizio()).confronto(aId, bId);
  }
}
