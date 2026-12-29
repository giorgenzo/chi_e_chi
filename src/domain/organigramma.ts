import { dettagliIncarico, type DettagliIncarico } from './dettagli';
import { AREE, nomeRuolo } from './etichette';
import { inStagione, stagioneDellaData } from './stagioni';
import type { Area, Competizione, DataIso, Incarico, Persona, Ruolo, RuoloVacante, Stagione } from './types';

/** Un Incarico con la sua Persona, pronto da mostrare. */
export interface VoceIncarico {
  incarico: Incarico;
  persona: Persona;
  /**
   * Data esatta di inizio, solo se cade nella stagione dell'Organigramma ("In carica dal…").
   * Assente se la fonte non la riporta o se l'incarico è iniziato in una stagione precedente.
   */
  inCaricoDal?: DataIso;
  /** Qualifica ufficiale, aree e responsabile, se l'Incarico li ha. */
  dettagli?: DettagliIncarico;
}

/**
 * I due stati di un ruolo nell'Organigramma (deciso dal committente il 12/12/2026):
 * - `nome`: una o più Persone (più di una nei ruoli multipli, o con Fonti discordanti);
 * - `vacante`: una fonte dice che è scoperto. È un dato esplicito, con la sua fonte.
 * Un ruolo senza nessuno dei due non ha stato: non compare.
 */
export type StatoRuolo =
  | { tipo: 'nome'; voci: VoceIncarico[]; discordanti: boolean }
  | { tipo: 'vacante'; vacante: RuoloVacante };

/** Un ruolo dell'Organigramma di un Club, con il nome a schermo e il suo stato. */
export interface PostoOrganigramma {
  ruolo: Ruolo;
  /** Nome a schermo: "Allenatore Primavera", "Scouting"… */
  etichetta: string;
  stato: StatoRuolo;
  /**
   * Incarico concluso nella stagione (ha la data `fine`): chi ha lasciato il ruolo.
   * Se ce n'è più d'uno, il più recente. Non fa parte dello stato: sta sotto il titolare o sotto "Vacante".
   */
  precedente?: VoceIncarico;
  /**
   * Altri ruoli che stanno nella stessa riga (`Ruolo.inRigaDi`), solo quelli con dati: Co-presidente e Patron
   * nella riga del Presidente. Se il ruolo principale manca, il primo di questi è la riga, con il suo nome.
   */
  inPiu?: PostoOrganigramma[];
}

export interface AreaOrganigramma {
  area: Area;
  posti: PostoOrganigramma[];
}

/** I ruoli dell'Organigramma standard di una Competizione, in ordine. */
export function ruoliPer(ruoli: Ruolo[], competizioneId: string): Ruolo[] {
  return ruoli
    .filter((r) => !r.competizioni || r.competizioni.includes(competizioneId))
    .sort((a, b) => AREE.indexOf(a.area) - AREE.indexOf(b.area) || a.ordine - b.ordine);
}

/** I ruoli di una riga: quello in vista e poi quelli che stanno con lui. */
export function postiDellaRiga(posto: PostoOrganigramma): PostoOrganigramma[] {
  return [posto, ...(posto.inPiu ?? [])];
}

/** Una riga per ruolo principale; i ruoli `inRigaDi` si accodano alla riga del loro principale. */
function raccogliRighe(posti: PostoOrganigramma[]): PostoOrganigramma[] {
  const righe = new Map<string, PostoOrganigramma>();
  for (const posto of posti) {
    const chiave = posto.ruolo.inRigaDi ?? posto.ruolo.id;
    const testa = righe.get(chiave);
    if (testa) (testa.inPiu ??= []).push(posto);
    else righe.set(chiave, posto);
  }
  return [...righe.values()];
}

/**
 * Costruisce l'Organigramma di un Club per una Stagione: compaiono solo i ruoli con almeno un titolare
 * o dichiarati Vacanti. Gli incarichi conclusi nella stagione (con `fine`) non sono titolari:
 * il più recente va in `precedente`. Se per errore un ruolo ha sia un nome sia un "vacante", vince il nome
 * (la verifica di coerenza segnala il caso).
 */
export function costruisciOrganigramma(o: {
  ruoli: Ruolo[];
  competizione: Competizione;
  stagione: Stagione;
  /** Incarichi del Club (anche passati: si filtrano qui). */
  incarichi: Incarico[];
  /** Ruoli vacanti del Club. */
  vacanti: RuoloVacante[];
  persona: (id: string) => Persona | undefined;
}): AreaOrganigramma[] {
  // Prima chi non ha una squadra seguita; poi per squadra giovanile, nell'ordine della Competizione.
  const ordineQualifica = (qualifica?: string) => {
    if (!qualifica) return -1;
    const i = o.competizione.squadreGiovanili?.indexOf(qualifica) ?? -1;
    return i >= 0 ? i : Number.MAX_SAFE_INTEGER;
  };
  const posti = ruoliPer(o.ruoli, o.competizione.id).flatMap((ruolo): PostoOrganigramma[] => {
    const etichetta = nomeRuolo(ruolo, o.competizione);
    const conDettagli = (v: VoceIncarico): VoceIncarico => {
      const dettagli = dettagliIncarico({ ...o, incarico: v.incarico, ruolo, etichetta });
      return dettagli ? { ...v, dettagli } : v;
    };
    const tutte = o.incarichi
      .filter((i) => i.ruoloId === ruolo.id && inStagione(o.stagione, i.dalla, i.alla))
      .flatMap((incarico) => {
        const persona = o.persona(incarico.personaId);
        return persona ? [{ incarico, persona }] : [];
      });
    // Un incarico con la data `fine` è concluso: non è più un titolare, ma resta come "Prima:…".
    const voci = tutte
      .filter((v) => !v.incarico.fine)
      .map((v): VoceIncarico => v.incarico.inizio && stagioneDellaData(v.incarico.inizio) === o.stagione
        ? { ...v, inCaricoDal: v.incarico.inizio }
        : v)
      .map(conDettagli)
      .sort((a, b) =>
        ordineQualifica(a.incarico.qualifica) - ordineQualifica(b.incarico.qualifica) ||
        a.persona.cognome.localeCompare(b.persona.cognome, 'it') || a.persona.nome.localeCompare(b.persona.nome, 'it'));
    const precedente = tutte
      .filter((v) => v.incarico.fine)
      .sort((a, b) => (b.incarico.fine ?? '').localeCompare(a.incarico.fine ?? ''))[0];
    const base = precedente ? { ruolo, etichetta, precedente } : { ruolo, etichetta };
    if (voci.length > 0) {
      const discordanti = voci.some((v) => v.incarico.attendibilita === 'fonti-discordanti');
      return [{ ...base, stato: { tipo: 'nome', voci, discordanti } }];
    }
    const vacante = o.vacanti.find((v) => v.ruoloId === ruolo.id && v.stagione === o.stagione);
    if (vacante) return [{ ...base, stato: { tipo: 'vacante', vacante } }];
    return [];
  });
  const righe = raccogliRighe(posti);
  return AREE.map((area) => ({ area, posti: righe.filter((p) => p.ruolo.area === area) }));
}

/** La verifica più recente tra i dati di un Organigramma ("Aggiornato N giorni fa"). */
export function ultimaVerifica(aree: AreaOrganigramma[]): string | undefined {
  let ultima: string | undefined;
  for (const { posti } of aree) {
    for (const { stato, precedente } of posti.flatMap(postiDellaRiga)) {
      const date = [
        ...(stato.tipo === 'nome' ? stato.voci.map((v) => v.incarico.verificatoIl)
          : [stato.vacante.verificatoIl]),
        ...(precedente ? [precedente.incarico.verificatoIl] : []),
      ];
      for (const d of date) if (!ultima || d > ultima) ultima = d;
    }
  }
  return ultima;
}
