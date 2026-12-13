// Rete (Collegamenti di una Persona) come grafo, vista per persona e Confronto.
// Due Persone sono collegate se sono state nello stesso Club nella stessa Stagione, in qualunque Ruolo:
// dagli Incarichi e dalla Carriera da calciatore. Le Persone si distinguono per id, mai per nome.
import { nomeRuolo } from './etichette';
import type { Indice } from './indice';
import { situazione, type VoceStorico } from './profilo';
import { stagioneDellaData, stagioniTra } from './stagioni';
import type { Club, Incarico, Persona, Stagione } from './types';

/** Come una Persona è stata in un Club in una Stagione. */
export type Come =
  | { tipo: 'incarico'; ruoloId: string; ruolo: string }
  | { tipo: 'calciatore' };

/** I nodi del grafo: persone, club, stagioni. */
export type NodoRete =
  | { tipo: 'persona'; id: string; persona: Persona; incaricoOggi?: VoceStorico }
  | { tipo: 'club'; id: string; club: Club; inDemo: boolean }
  | { tipo: 'stagione'; id: Stagione };

/** Un legame: una Persona in un Club in una Stagione, con il "come". */
export interface LegameRete {
  personaId: string;
  clubId: string;
  stagione: Stagione;
  come: Come;
}

/**
 * Il grafo di una Persona: i suoi legami e quelli di chi era nello stesso Club nella stessa Stagione.
 * Due Persone sono collegate se hanno un legame con la stessa coppia (club, stagione).
 */
export interface GrafoRete {
  centroId: string;
  nodi: NodoRete[];
  legami: LegameRete[];
}

/** Un Club e una Stagione condivisi: come c'era la persona del Profilo e come c'era l'altra. */
export interface ComuneRete {
  club: Club;
  stagione: Stagione;
  mio: Come[];
  suo: Come[];
  /** "compagni di squadra", "DS e allenatore": prima la persona di `mio`, poi quella di `suo`. */
  come: string;
}

/** Una riga della Rete: una Persona collegata. */
export interface Collegato {
  persona: Persona;
  incaricoOggi?: VoceStorico;
  /** Stagioni diverse in cui le due Persone sono state nello stesso Club. */
  stagioniInComune: number;
  /** Dalla stagione più recente. */
  comune: ComuneRete[];
}

export type FiltroRete = 'tutti' | 'oggi';

export interface VistaRete {
  filtro: FiltroRete;
  /** Persone collegate in tutto, qualunque sia il filtro ("34 persone collegate"). */
  totale: number;
  /** Prima chi ha un incarico oggi, poi chi ha più stagioni in comune. */
  righe: Collegato[];
}

/** Ciò che le due Persone di un confronto hanno fatto nello stesso Club nella stessa Stagione. */
export interface ClubInComune {
  club: Club;
  stagione: Stagione;
  a: Come[];
  b: Come[];
}

export interface Conoscenza {
  persona: Persona;
  incaricoOggi?: VoceStorico;
  /** Come conosce la prima (in `mio` c'è la prima Persona, in `suo` la conoscenza). */
  conA: ComuneRete[];
  /** Come conosce la seconda. */
  conB: ComuneRete[];
}

export interface Confronto {
  a: Persona;
  b: Persona;
  inComune: ClubInComune[];
  conoscenze: Conoscenza[];
}

export interface OpzioniGrafo {
  /** Solo i ruoli dell'Organigramma standard. Il Confronto non la usa: comprende i ruoli in più. */
  soloStandard?: boolean;
}

const chiaveDi = (l: Pick<LegameRete, 'clubId' | 'stagione'>) => `${l.clubId}|${l.stagione}`;

/** Un legame per ogni stagione di ogni Incarico. */
function legamiDagliIncarichi(indice: Indice, o: OpzioniGrafo): LegameRete[] {
  return indice.incarichi.flatMap((i) => {
    const ruolo = indice.ruoloPerId.get(i.ruoloId);
    if (!ruolo || !indice.clubPerId.has(i.clubId) || (o.soloStandard && ruolo.fuoriStandard)) return [];
    const ultima = i.alla ?? (i.fine ? stagioneDellaData(i.fine) : undefined) ?? indice.stagione;
    const collocazione = indice.collocazione(i.clubId);
    const come: Come = { tipo: 'incarico', ruoloId: ruolo.id, ruolo: nomeRuolo(ruolo, collocazione?.competizione) };
    return stagioniTra(i.dalla, ultima).map((stagione) => ({ personaId: i.personaId, clubId: i.clubId, stagione, come }));
  });
}

/** Un legame per ogni stagione di ogni periodo della Carriera da calciatore. */
function legamiDaCalciatore(indice: Indice): LegameRete[] {
  return indice.carriere.flatMap((c) => !indice.clubPerId.has(c.clubId) ? [] : stagioniTra(c.dalla, c.alla)
    .map((stagione): LegameRete => ({ personaId: c.personaId, clubId: c.clubId, stagione, come: { tipo: 'calciatore' } })));
}

export function grafoDi(indice: Indice, personaId: string, opzioni: OpzioniGrafo = {}): GrafoRete | undefined {
  if (!indice.personaPerId.has(personaId)) return undefined;
  const tutti = [...legamiDagliIncarichi(indice, opzioni), ...legamiDaCalciatore(indice)];
  const mie = new Set(tutti.filter((l) => l.personaId === personaId).map(chiaveDi));
  const legami = tutti.filter((l) => mie.has(chiaveDi(l)) && indice.personaPerId.has(l.personaId));

  const persone = new Set([personaId, ...legami.map((l) => l.personaId)]);
  // Gli incarichi raccolti per persona una volta sola: `situazione` non li rilegge tutti per ogni nodo.
  const perPersona = new Map<string, Incarico[]>();
  for (const i of indice.incarichi) {
    if (!persone.has(i.personaId)) continue;
    const suoi = perPersona.get(i.personaId);
    if (suoi) suoi.push(i);
    else perPersona.set(i.personaId, [i]);
  }
  const incaricoOggi = (id: string) => situazione({ ...indice, incarichi: perPersona.get(id) ?? [] }, id).attuale;
  const nodi: NodoRete[] = [
    ...[...persone].map((id): NodoRete => ({
      tipo: 'persona', id, persona: indice.personaPerId.get(id)!, incaricoOggi: incaricoOggi(id),
    })),
    ...[...new Set(legami.map((l) => l.clubId))].map((id): NodoRete => ({
      tipo: 'club', id, club: indice.clubPerId.get(id)!, inDemo: !!indice.collocazione(id),
    })),
    ...[...new Set(legami.map((l) => l.stagione))].sort().map((id): NodoRete => ({ tipo: 'stagione', id })),
  ];
  return { centroId: personaId, nodi, legami };
}

/** I ruoli che nel "come" hanno un nome breve; gli altri usano il loro, con l'iniziale minuscola. */
const NOMI_BREVI: Record<string, string> = {
  'direttore-sportivo': 'DS',
  allenatore: 'allenatore',
  'scouting-prima-squadra': 'scout',
  'scouting-settore-giovanile': 'scout',
  'amministratore-delegato': 'amministratore delegato',
};

const nomeBreve = (c: Come) =>
  c.tipo === 'calciatore' ? 'calciatore' : NOMI_BREVI[c.ruoloId] ?? c.ruolo.charAt(0).toLowerCase() + c.ruolo.slice(1);

/** "compagni di squadra", "DS e allenatore", "entrambi: scout"; più ruoli della stessa persona: "DS/allenatore". */
function descriviCome(mio: Come[], suo: Come[]): string {
  const [a, b] = [mio, suo].map((v) => [...new Set(v.map(nomeBreve))].join('/'));
  if (a !== b) return `${a} e ${b}`;
  return a === 'calciatore' ? 'compagni di squadra' : `entrambi: ${a}`;
}

/** Senza doppioni (due incarichi nello stesso ruolo nella stessa stagione contano una volta). */
function unici(come: Come[]): Come[] {
  return [...new Map(come.map((c) => [c.tipo === 'incarico' ? c.ruoloId : c.tipo, c])).values()];
}

const stagioni = (...gruppi: { stagione: Stagione }[][]) => new Set(gruppi.flat().map((c) => c.stagione)).size;

const perNome = (a: Persona, b: Persona) =>
  a.cognome.localeCompare(b.cognome, 'it') || a.nome.localeCompare(b.nome, 'it') || a.id.localeCompare(b.id);

/** La Rete per persona, ricavata SOLO dal grafo: non rilegge gli Incarichi. */
export function vistaPerPersona(grafo: GrafoRete, filtro: FiltroRete = 'tutti'): VistaRete {
  const persone = new Map<string, Extract<NodoRete, { tipo: 'persona' }>>();
  const club = new Map<string, Club>();
  for (const n of grafo.nodi) {
    if (n.tipo === 'persona') persone.set(n.id, n);
    if (n.tipo === 'club') club.set(n.id, n.club);
  }

  // Per ogni coppia (club, stagione): come c'era ciascuna Persona.
  const presenze = new Map<string, Map<string, Come[]>>();
  for (const l of grafo.legami) {
    const gruppo = presenze.get(chiaveDi(l)) ?? new Map<string, Come[]>();
    presenze.set(chiaveDi(l), gruppo.set(l.personaId, [...(gruppo.get(l.personaId) ?? []), l.come]));
  }

  const collegati = new Map<string, ComuneRete[]>();
  for (const [chiave, gruppo] of presenze) {
    const mio = gruppo.get(grafo.centroId);
    if (!mio) continue;
    const [clubId, stagione] = chiave.split('|');
    for (const [personaId, suo] of gruppo) {
      if (personaId === grafo.centroId) continue;
      const voce = { club: club.get(clubId)!, stagione, mio: unici(mio), suo: unici(suo) };
      collegati.set(personaId, [...(collegati.get(personaId) ?? []), { ...voce, come: descriviCome(voce.mio, voce.suo) }]);
    }
  }

  const tutte = [...collegati].map(([id, comune]): Collegato => {
    const nodo = persone.get(id)!;
    return {
      persona: nodo.persona,
      incaricoOggi: nodo.incaricoOggi,
      stagioniInComune: stagioni(comune),
      comune: comune.sort((a, b) => b.stagione.localeCompare(a.stagione) || a.club.nome.localeCompare(b.club.nome, 'it')),
    };
  });
  const righe = tutte
    .filter((r) => filtro === 'tutti' || r.incaricoOggi)
    .sort((a, b) =>
      Number(!!b.incaricoOggi) - Number(!!a.incaricoOggi) ||
      b.stagioniInComune - a.stagioniInComune ||
      perNome(a.persona, b.persona));
  return { filtro, totale: tutte.length, righe };
}

/** Club e stagioni in comune e conoscenze in comune, dai due grafi. Comprende i ruoli in più. */
export function confronta(indice: Indice, aId: string, bId: string): Confronto | undefined {
  const a = indice.personaPerId.get(aId);
  const b = indice.personaPerId.get(bId);
  if (!a || !b || aId === bId) return undefined;
  const reteDi = (id: string) => vistaPerPersona(grafoDi(indice, id)!).righe;
  const diA = reteDi(aId);
  const diB = new Map(reteDi(bId).map((r) => [r.persona.id, r]));

  const inComune = (diA.find((r) => r.persona.id === bId)?.comune ?? [])
    .map(({ club, stagione, mio, suo }) => ({ club, stagione, a: mio, b: suo }));
  const conoscenze = diA
    .flatMap((r): Conoscenza[] => {
      const altra = r.persona.id === bId ? undefined : diB.get(r.persona.id);
      return altra ? [{ persona: r.persona, incaricoOggi: r.incaricoOggi, conA: r.comune, conB: altra.comune }] : [];
    })
    .sort((x, y) =>
      Number(!!y.incaricoOggi) - Number(!!x.incaricoOggi) ||
      stagioni(y.conA, y.conB) - stagioni(x.conA, x.conB) ||
      perNome(x.persona, y.persona));
  return { a, b, inComune, conoscenze };
}
