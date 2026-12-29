import { zonaPer, zoneDi } from '../domain/classifica';
import { etichettaCompetizione, nomeCompleto, nomeRuolo } from '../domain/etichette';
import { creaIndice, type Indice } from '../domain/indice';
import {
  dataRiferimento, filtraCambi, opzioniFiltri, ricavaCambi, riepiloga, type FiltriNovita,
} from '../domain/novita';
import { costruisciOrganigramma, ultimaVerifica } from '../domain/organigramma';
import { carriera, personaDi, situazione } from '../domain/profilo';
import { confronta, grafoDi, vistaPerPersona, type FiltroRete, type GrafoRete } from '../domain/rete';
import type { Club, Competizione, DataIso, Persona } from '../domain/types';
import { punteggio } from '../lib/ricerca';
import { caricaDatiDemo, DATA_DATI_DEMO } from './caricaDemo';
import type {
  ClassificaGirone, DataService, DettaglioFonte, PersonaTrovata, ProfiloPersona, RiferimentoFonte, SchedaClub,
} from './DataService';
import type { DatiDemo } from './formatoFile';

/** Quante persone al massimo mostra la scelta della persona. */
const MAX_PERSONE = 20;

/**
 * Servizio dati della demo: legge i file JSON e calcola in memoria.
 * Restituisce sempre copie nuove: le schermate non possono modificare i dati per sbaglio.
 */
export class DemoDataService implements DataService {
  private readonly d: DatiDemo;
  private readonly club: Map<string, Club>;
  private readonly persone: Map<string, Persona>;
  private readonly indice: Indice;
  /** I dati della demo non cambiano: un grafo si calcola una volta per persona. */
  private readonly grafi = new Map<string, GrafoRete>();

  /** «Oggi» di Novità, chiesto a ogni calcolo. */
  private readonly oggi: () => DataIso;

  /**
   * Senza argomenti è la demo dell'app: «oggi» è la data dei dati inventati.
   * Con dati passati da fuori e senza `oggi`, è l'istantanea della classifica più recente.
   */
  constructor(passati?: DatiDemo, oggi?: () => DataIso) {
    const dati = passati ?? caricaDatiDemo();
    this.d = dati;
    this.oggi = oggi ?? (passati ? () => dataRiferimento(dati.classifiche) : () => DATA_DATI_DEMO);
    this.club = new Map(dati.club.map((c) => [c.id, c]));
    this.persone = new Map(dati.persone.map((p) => [p.id, p]));
    this.indice = creaIndice(dati);
  }

  async paesi() {
    const conCompetizioni = new Set(this.d.competizioni.map((c) => c.paeseId));
    return copia(this.d.paesi.filter((p) => conCompetizioni.has(p.id)).sort((a, b) => a.ordine - b.ordine));
  }

  async competizioni(paeseId: string) {
    return copia(this.d.competizioni.filter((c) => c.paeseId === paeseId).sort((a, b) => a.livello - b.livello));
  }

  async classifica(competizioneId: string, gironeId?: string): Promise<ClassificaGirone | undefined> {
    return copia(this.classificaInterna(competizioneId, gironeId));
  }

  async clubDelGirone(competizioneId: string, gironeId?: string): Promise<Club[] | undefined> {
    const scelto = this.gironeIncluso(competizioneId, gironeId);
    if (!scelto) return undefined;
    const ids = this.d.partecipazioni
      .filter((p) => p.stagione === this.d.stagione && p.competizioneId === competizioneId && p.gironeId === scelto.girone?.id)
      .map((p) => p.clubId);
    return copia(ids.flatMap((id) => this.club.get(id) ?? []).sort((a, b) => a.nome.localeCompare(b.nome, 'it')));
  }

  async schedaClub(clubId: string): Promise<SchedaClub | undefined> {
    const club = this.club.get(clubId);
    const p = this.d.partecipazioni.find((x) => x.clubId === clubId && x.stagione === this.d.stagione);
    const competizione = p && this.d.competizioni.find((c) => c.id === p.competizioneId);
    const paese = club && this.d.paesi.find((x) => x.id === club.paeseId);
    if (!club || !p || !competizione || !paese) return undefined;
    const girone = competizione.gironi.find((g) => g.id === p.gironeId);
    const organigramma = costruisciOrganigramma({
      ruoli: this.d.ruoli,
      competizione,
      stagione: this.d.stagione,
      incarichi: this.d.incarichi.filter((i) => i.clubId === clubId),
      vacanti: this.d.vacanti.filter((v) => v.clubId === clubId),
      persona: (id) => this.persone.get(id),
    });
    return copia({
      club,
      paese,
      competizione,
      girone,
      stagione: this.d.stagione,
      etichetta: etichettaCompetizione(competizione, girone),
      classifica: this.classificaInterna(competizione.id, girone?.id)?.righe.find((r) => r.club.id === clubId),
      organigramma,
      ultimaVerifica: ultimaVerifica(organigramma),
    });
  }

  async fonte(rif: RiferimentoFonte): Promise<DettaglioFonte | undefined> {
    const dato = rif.tipo === 'incarico' ? this.d.incarichi.find((i) => i.id === rif.id)
      : rif.tipo === 'vacante' ? this.d.vacanti.find((v) => v.id === rif.id)
      : this.d.carriere.find((c) => c.id === rif.id);
    if (!dato) return undefined;
    const fonte = this.d.fonti.find((f) => f.id === dato.fonteId);
    const club = this.club.get(dato.clubId);
    const ruolo = 'ruoloId' in dato ? this.d.ruoli.find((r) => r.id === dato.ruoloId) : undefined;
    if (!fonte || !club || ('ruoloId' in dato && !ruolo)) return undefined;
    const base = {
      rif, fonte, club, verificatoIl: dato.verificatoIl,
      ruolo: ruolo ? nomeRuolo(ruolo, this.competizioneDi(club.id)) : 'Calciatore',
    };
    if ('personaId' in dato) {
      const dicitura = 'dicitura' in dato ? dato.dicitura : undefined;
      return copia({
        ...base, attendibilita: dato.attendibilita, persona: this.persone.get(dato.personaId),
        ...(dicitura ? { dicitura } : {}),
      });
    }
    return copia({ ...base, nota: dato.nota });
  }

  // --- V2 ---

  async dataRiferimento() {
    return this.oggi();
  }

  async novita(filtri?: FiltriNovita) {
    return copia(this.cambi(filtri));
  }

  async riepilogoSettimana(filtri?: FiltriNovita) {
    return riepiloga(this.cambi(filtri), this.oggi());
  }

  async opzioniNovita(filtri?: FiltriNovita) {
    return opzioniFiltri(this.indice, filtri);
  }

  async profilo(personaId: string): Promise<ProfiloPersona | undefined> {
    const persona = personaDi(this.indice, personaId);
    if (!persona) return undefined;
    const rete = vistaPerPersona(this.grafo(personaId)!);
    return copia({
      persona,
      ...situazione(this.indice, personaId),
      carriera: carriera(this.indice, personaId),
      rete: { totale: rete.totale, anteprima: rete.righe.slice(0, 3) },
    });
  }

  async cercaPersone(testo: string, opzioni: { escludi?: string } = {}): Promise<PersonaTrovata[]> {
    const trovate = this.d.persone
      .flatMap((persona) => {
        const p = persona.id === opzioni.escludi ? null : punteggio(testo, nomeCompleto(persona));
        return p === null ? [] : [{ persona, p }];
      })
      .sort((a, b) => a.p - b.p || a.persona.cognome.localeCompare(b.persona.cognome, 'it') ||
        a.persona.nome.localeCompare(b.persona.nome, 'it'))
      .slice(0, MAX_PERSONE);
    return copia(trovate.map(({ persona }) => {
      const { attuale, ultimo } = situazione(this.indice, persona.id);
      return { persona, incarico: attuale ?? ultimo, oggi: !!attuale };
    }));
  }

  async grafoRete(personaId: string) {
    return copia(this.grafo(personaId));
  }

  async rete(personaId: string, filtro?: FiltroRete) {
    const grafo = this.grafo(personaId);
    return copia(grafo && vistaPerPersona(grafo, filtro));
  }

  async confronto(aId: string, bId: string) {
    return copia(confronta(this.indice, aId, bId));
  }

  private cambi(filtri?: FiltriNovita) {
    return filtraCambi(ricavaCambi(this.indice, this.oggi()), filtri);
  }

  private grafo(personaId: string): GrafoRete | undefined {
    const pronto = this.grafi.get(personaId) ?? grafoDi(this.indice, personaId);
    if (pronto) this.grafi.set(personaId, pronto);
    return pronto;
  }

  private competizioneDi(clubId: string): Competizione | undefined {
    const p = this.d.partecipazioni.find((x) => x.clubId === clubId && x.stagione === this.d.stagione);
    return p && this.d.competizioni.find((c) => c.id === p.competizioneId);
  }

  /** La competizione e il girone richiesti, se ci sono e il girone è incluso. */
  private gironeIncluso(competizioneId: string, gironeId?: string) {
    const competizione = this.d.competizioni.find((c) => c.id === competizioneId);
    if (!competizione) return undefined;
    const girone = competizione.gironi.find((g) => g.id === gironeId);
    if (competizione.gironi.length > 0 && !girone?.incluso) return undefined;
    return { competizione, girone };
  }

  private classificaInterna(competizioneId: string, gironeId?: string): ClassificaGirone | undefined {
    const scelto = this.gironeIncluso(competizioneId, gironeId);
    if (!scelto) return undefined;
    const { competizione, girone } = scelto;
    const k = this.d.classifiche.find((x) =>
      x.competizioneId === competizioneId && x.stagione === this.d.stagione && x.gironeId === girone?.id);
    const paese = this.d.paesi.find((x) => x.id === competizione.paeseId);
    if (!k || !paese) return undefined;
    const zone = zoneDi(competizione, girone);
    const righe = [...k.righe]
      .sort((a, b) => a.posizione - b.posizione)
      .flatMap((r) => {
        const club = this.club.get(r.clubId);
        return club ? [{ ...r, club, zona: zonaPer(r.posizione, zone) }] : [];
      });
    return {
      paese, competizione, girone, stagione: k.stagione,
      etichetta: etichettaCompetizione(competizione, girone),
      righe, attribuzione: k.attribuzione,
    };
  }
}

function copia<T>(x: T): T {
  return x === undefined ? x : structuredClone(x);
}
