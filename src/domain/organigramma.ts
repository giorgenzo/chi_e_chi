import { AREE, nomeRuolo } from './etichette';
import { inStagione } from './stagioni';
import type { Area, Competizione, Incarico, Persona, Ruolo, RuoloVacante, Stagione } from './types';

/** Un Incarico con la sua Persona, pronto da mostrare. */
export interface VoceIncarico {
  incarico: Incarico;
  persona: Persona;
}

/**
 * I tre stati di un ruolo nell'Organigramma (IPOTESI su D2):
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
 * in uno dei tre stati. Se per errore un ruolo ha sia un nome sia un "vacante", vince il nome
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
  const posti = ruoliPer(o.ruoli, o.competizione.id).map((ruolo): PostoOrganigramma => {
    const voci = o.incarichi
      .filter((i) => i.ruoloId === ruolo.id && inStagione(o.stagione, i.dalla, i.alla))
      .flatMap((incarico) => {
        const persona = o.persona(incarico.personaId);
        return persona ? [{ incarico, persona }] : [];
      })
      .sort((a, b) =>
        a.persona.cognome.localeCompare(b.persona.cognome, 'it') || a.persona.nome.localeCompare(b.persona.nome, 'it'));
    const etichetta = nomeRuolo(ruolo, o.competizione);
    if (voci.length > 0) {
      const discordanti = voci.some((v) => v.incarico.attendibilita === 'fonti-discordanti');
      return { ruolo, etichetta, stato: { tipo: 'nome', voci, discordanti } };
    }
    const vacante = o.vacanti.find((v) => v.ruoloId === ruolo.id && v.stagione === o.stagione);
    if (vacante) return { ruolo, etichetta, stato: { tipo: 'vacante', vacante } };
    return { ruolo, etichetta, stato: { tipo: 'non-trovato' } };
  });
  return AREE.map((area) => ({ area, posti: posti.filter((p) => p.ruolo.area === area) }));
}

/** La verifica più recente tra i dati di un Organigramma ("Aggiornato N giorni fa"). */
export function ultimaVerifica(aree: AreaOrganigramma[]): string | undefined {
  let ultima: string | undefined;
  for (const { posti } of aree) {
    for (const { stato } of posti) {
      const date = stato.tipo === 'nome' ? stato.voci.map((v) => v.incarico.verificatoIl)
        : stato.tipo === 'vacante' ? [stato.vacante.verificatoIl] : [];
      for (const d of date) if (!ultima || d > ultima) ultima = d;
    }
  }
  return ultima;
}
