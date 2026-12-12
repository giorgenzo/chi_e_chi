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
}

/**
 * I tre stati di un ruolo nell'Organigramma (deciso dal committente l'11/12/2026):
 * - `nome`: una o più Persone (più di una solo per Scouting, o con Fonti discordanti);
 * - `non-trovato`: le fonti non dicono chi lo ricopre. Si ricava: nessun dato per quel ruolo;
 * - `vacante`: una fonte dice che è scoperto. È un dato esplicito, con la sua fonte.
 */
export type StatoRuolo =
  | { tipo: 'nome'; voci: VoceIncarico[]; discordanti: boolean }
  | { tipo: 'non-trovato' }
  | { tipo: 'vacante'; vacante: RuoloVacante };

/** Un ruolo dell'Organigramma di un Club, con il nome a schermo e il suo stato. */
export interface PostoOrganigramma {
  ruolo: Ruolo;
  /** Nome a schermo: "Allenatore Primavera", "Scouting"… */
  etichetta: string;
  stato: StatoRuolo;
  /**
   * Incarico concluso nella stagione (ha la data `fine`): chi ha lasciato il ruolo.
   * Se ce n'è più d'uno, il più recente. Non fa parte dello stato: sta sotto il titolare,
   * sotto "Vacante" o sotto "Non trovato".
   */
  precedente?: VoceIncarico;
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

/**
 * Costruisce l'Organigramma di un Club per una Stagione: ogni ruolo compare sempre,
 * in uno dei tre stati; fanno eccezione i ruoli `soloSePresente`, che senza dati non compaiono. Gli incarichi conclusi nella stagione (con `fine`) non sono titolari:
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
  // Prima i titolari; poi per squadra giovanile, nell'ordine della Competizione; in fondo le altre qualifiche.
  const ordineQualifica = (qualifica?: string) => {
    if (!qualifica) return -1;
    const i = o.competizione.squadreGiovanili?.indexOf(qualifica) ?? -1;
    return i >= 0 ? i : Number.MAX_SAFE_INTEGER;
  };
  const posti = ruoliPer(o.ruoli, o.competizione.id).flatMap((ruolo): PostoOrganigramma[] => {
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
      .sort((a, b) =>
        ordineQualifica(a.incarico.qualifica) - ordineQualifica(b.incarico.qualifica) ||
        a.persona.cognome.localeCompare(b.persona.cognome, 'it') || a.persona.nome.localeCompare(b.persona.nome, 'it'));
    const precedente = tutte
      .filter((v) => v.incarico.fine)
      .sort((a, b) => (b.incarico.fine ?? '').localeCompare(a.incarico.fine ?? ''))[0];
    const etichetta = nomeRuolo(ruolo, o.competizione);
    const base = precedente ? { ruolo, etichetta, precedente } : { ruolo, etichetta };
    if (voci.length > 0) {
      // Le Fonti discordanti riguardano solo i titolari: patron e co-presidenti non sono "alternative".
      const discordanti = voci.some((v) => !v.incarico.qualifica && v.incarico.attendibilita === 'fonti-discordanti');
      return [{ ...base, stato: { tipo: 'nome', voci, discordanti } }];
    }
    const vacante = o.vacanti.find((v) => v.ruoloId === ruolo.id && v.stagione === o.stagione);
    if (vacante) return [{ ...base, stato: { tipo: 'vacante', vacante } }];
    // Un ruolo "solo se presente" senza dati non compare: mai "Non trovato".
    if (ruolo.soloSePresente) return [];
    return [{ ...base, stato: { tipo: 'non-trovato' } }];
  });
  return AREE.map((area) => ({ area, posti: posti.filter((p) => p.ruolo.area === area) }));
}

/** La verifica più recente tra i dati di un Organigramma ("Aggiornato N giorni fa"). */
export function ultimaVerifica(aree: AreaOrganigramma[]): string | undefined {
  let ultima: string | undefined;
  for (const { posti } of aree) {
    for (const { stato, precedente } of posti) {
      const date = [
        ...(stato.tipo === 'nome' ? stato.voci.map((v) => v.incarico.verificatoIl)
          : stato.tipo === 'vacante' ? [stato.vacante.verificatoIl] : []),
        ...(precedente ? [precedente.incarico.verificatoIl] : []),
      ];
      for (const d of date) if (!ultima || d > ultima) ultima = d;
    }
  }
  return ultima;
}
