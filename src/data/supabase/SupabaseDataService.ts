import type { FiltriNovita } from '../../domain/novita';
import type { FiltroRete } from '../../domain/rete';
import type { DataService, RiferimentoFonte } from '../DataService';
import { DemoDataService } from '../DemoDataService';
import { leggiTutto, type ClientLettura } from './lettura';
import { componiDaRighe } from './mappe';

/**
 * Servizio dati su Supabase: legge tutto una volta, ricompone la forma della demo e lascia il calcolo
 * (Novità, Rete, Confronto…) a `DemoDataService`. Portare i calcoli nel database è una scelta di v0.3b.
 * Se la lettura fallisce ogni richiesta riceve l'errore, e la successiva riprova da capo.
 */
export class SupabaseDataService implements DataService {
  private readonly apriClient: () => ClientLettura | Promise<ClientLettura>;
  private pronto?: Promise<DemoDataService>;

  constructor(apriClient: () => ClientLettura | Promise<ClientLettura>) {
    this.apriClient = apriClient;
  }

  private servizio(): Promise<DemoDataService> {
    this.pronto ??= this.carica().catch((errore: unknown) => {
      this.pronto = undefined;
      throw errore;
    });
    return this.pronto;
  }

  private async carica() {
    return new DemoDataService(componiDaRighe(await leggiTutto(await this.apriClient())));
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
