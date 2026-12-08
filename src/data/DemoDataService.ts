import { zonaPer, zoneDi } from '../domain/classifica';
import { etichettaCompetizione, nomeRuolo } from '../domain/etichette';
import { costruisciOrganigramma, ultimaVerifica } from '../domain/organigramma';
import type { Club, Competizione, Persona } from '../domain/types';
import { caricaDatiDemo } from './caricaDemo';
import type { ClassificaGirone, DataService, DettaglioFonte, RiferimentoFonte, SchedaClub } from './DataService';
import type { DatiDemo } from './formatoFile';

/**
 * Servizio dati della demo: legge i file JSON e calcola in memoria.
 * Restituisce sempre copie nuove: le schermate non possono modificare i dati per sbaglio.
 */
export class DemoDataService implements DataService {
  private readonly d: DatiDemo;
  private readonly club: Map<string, Club>;
  private readonly persone: Map<string, Persona>;

  constructor(dati: DatiDemo = caricaDatiDemo()) {
    this.d = dati;
    this.club = new Map(dati.club.map((c) => [c.id, c]));
    this.persone = new Map(dati.persone.map((p) => [p.id, p]));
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
    const dato = rif.tipo === 'incarico'
      ? this.d.incarichi.find((i) => i.id === rif.id)
      : this.d.vacanti.find((v) => v.id === rif.id);
    if (!dato) return undefined;
    const fonte = this.d.fonti.find((f) => f.id === dato.fonteId);
    const club = this.club.get(dato.clubId);
    const ruolo = this.d.ruoli.find((r) => r.id === dato.ruoloId);
    if (!fonte || !club || !ruolo) return undefined;
    const base = { rif, fonte, club, verificatoIl: dato.verificatoIl, ruolo: nomeRuolo(ruolo, this.competizioneDi(club.id)) };
    if ('personaId' in dato) {
      return copia({ ...base, attendibilita: dato.attendibilita, persona: this.persone.get(dato.personaId) });
    }
    return copia({ ...base, nota: dato.nota });
  }

  private competizioneDi(clubId: string): Competizione | undefined {
    const p = this.d.partecipazioni.find((x) => x.clubId === clubId && x.stagione === this.d.stagione);
    return p && this.d.competizioni.find((c) => c.id === p.competizioneId);
  }

  private classificaInterna(competizioneId: string, gironeId?: string): ClassificaGirone | undefined {
    const competizione = this.d.competizioni.find((c) => c.id === competizioneId);
    if (!competizione) return undefined;
    const girone = competizione.gironi.find((g) => g.id === gironeId);
    if (competizione.gironi.length > 0 && (!girone || !girone.incluso)) return undefined;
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
