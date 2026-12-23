// Dai testi del file ai valori dell'app: ruoli, club, persone, date, nazionalità.
// Regola di fondo: si riconosce solo ciò che corrisponde; il resto lo decide una persona.
import { dataValida } from '../coda/contenuto';
import type { RigheTabelle, Tabelle } from '../data/supabase/righe';
import { distanza } from '../lib/ricerca';
import type { Cella } from './lettura';
import { chiave } from './testo';

// ---------------------------------------------------------------------------
// Ruoli (specifica §4 e menu del modello, §9)
// ---------------------------------------------------------------------------

const ETICHETTE_RUOLO: Record<string, string[]> = {
  presidente: ['Presidente'],
  'co-presidente': ['Co-presidente', 'Copresidente'],
  patron: ['Patron'],
  'direttore-generale': ['Direttore generale', 'DG'],
  'amministratore-delegato': ['Amministratore delegato', 'AD', 'CEO', 'Amministratore delegato / CEO'],
  'direttore-operativo': ['Direttore operativo'],
  'direttore-sportivo': ['Direttore sportivo', 'DS'],
  'scouting-prima-squadra': ['Responsabile scouting', 'Scouting', 'Capo scouting prima squadra', 'Scouting prima squadra'],
  allenatore: ['Allenatore prima squadra', 'Allenatore 1ª squadra'],
  'responsabile-settore-giovanile': ['Responsabile settore giovanile', 'Responsabile SG'],
  'vice-responsabile-settore-giovanile': ['Vice responsabile SG', 'Vice responsabile settore giovanile'],
  'coordinatore-settore-giovanile': ['Coordinatore settore giovanile'],
  'capo-scouting': ['Capo scouting SG', 'Capo scouting settore giovanile'],
  'scouting-settore-giovanile': [
    'Scout Primavera', 'Scout U18/U17', 'Scout U16/U15', 'Scout U14/U13', 'Scouting attività di base',
    'Scouting territoriale', 'Altri osservatori', 'Scouting settore giovanile',
  ],
  'allenatore-giovanile': [
    'Allenatore Juniores Nazionale U19', 'Allenatore Primavera / U19', 'Allenatore Primavera / Juniores',
    'Allenatore Primavera / Juniores U19', 'Allenatore Primavera',
  ],
  'allenatore-altra-squadra-giovanile': [
    'Allenatore altra squadra giovanile', 'Allenatore U18', 'Allenatore U17', 'Allenatore U16', 'Allenatore U15',
    'Allenatore U14', 'Allenatore U13',
  ],
};

/** Le squadre seguite ammesse, dalla più alta. */
export const QUALIFICHE = [
  'Primavera', 'U19', 'U18', 'U17', 'U16', 'U15', 'U14', 'U13', 'Attività di base', 'Territoriale',
];

/** La squadra scritta dentro l'etichetta di uno scout o di un allenatore («Scout U18/U17» → «U18»). */
const QUALIFICA_NEL_RUOLO = /^(?:scout|scouting|allenatore) (primavera|u1[3-9]|attivita di base|territoriale)\b/;

/** La più alta tra le squadre scritte («U18/U17» → «U18»); `null` se una non è ammessa. */
export function leggiQualifica(testo: string): string | null {
  const trovate = testo.split('/').map((pezzo) => QUALIFICHE.findIndex((q) => chiave(q) === chiave(pezzo)));
  return trovate.includes(-1) ? null : QUALIFICHE[Math.min(...trovate)];
}

const RUOLO_PER_ETICHETTA = new Map(
  Object.entries(ETICHETTE_RUOLO).flatMap(([id, etichette]) => [id, ...etichette].map((e) => [chiave(e), id] as const)),
);

/** Il codice del ruolo (che il catalogo potrebbe non avere ancora) e la squadra scritta nell'etichetta. */
export function riconosciRuolo(testo: string): { ruoloId: string; qualifica?: string } | undefined {
  const k = chiave(testo);
  const ruoloId = RUOLO_PER_ETICHETTA.get(k);
  if (!ruoloId) return undefined;
  const squadra = QUALIFICA_NEL_RUOLO.exec(k)?.[1];
  const qualifica = squadra ? QUALIFICHE.find((q) => chiave(q) === squadra) : undefined;
  return { ruoloId, ...(qualifica ? { qualifica } : {}) };
}

// ---------------------------------------------------------------------------
// Club
// ---------------------------------------------------------------------------

export type ClubRiconosciuto =
  | { id: string; nome: string }
  /** Non lo scelgo io: il motivo, con l'eventuale club più simile. */
  | { motivo: string };

/** Sigle di società che non distinguono un club dall'altro: servono solo a cercare il più simile. */
const SIGLE_CLUB = new Set(['ac', 'as', 'asd', 'ssd', 'fc', 'us', 'usd', 'ss', 'sc', 'calcio', 'polisportiva', 'pol']);
const senzaSigle = (k: string) => k.split(' ').filter((p) => !SIGLE_CLUB.has(p)).join(' ') || k;

export function riconoscitoreClub(t: Tabelle, stagione: string) {
  const perNome = new Map<string, RigheTabelle['club'][]>();
  for (const c of t.club) perNome.set(chiave(c.nome), [...(perNome.get(chiave(c.nome)) ?? []), c]);
  const competizioni = new Map(t.competizioni.map((c) => [c.id, chiave(c.nome)]));

  const inCompetizione = (clubId: string, competizione: string, girone: string) => t.partecipazioni.some((p) =>
    p.club_id === clubId && p.stagione === stagione && competizioni.get(p.competizione_id) === chiave(competizione) &&
    (girone === '' || chiave(p.girone_id ?? '') === chiave(girone).replace(/^girone /, '')));

  function piuSimile(k: string, competizione: string, girone: string) {
    const cercato = senzaSigle(k);
    const vicini = t.club.flatMap((c) => {
      const nome = senzaSigle(chiave(c.nome));
      const contiene = ` ${nome} `.includes(` ${cercato} `) || ` ${cercato} `.includes(` ${nome} `);
      const d = contiene ? 0 : distanza(cercato, nome);
      return d <= Math.floor(Math.max(cercato.length, nome.length) / 4)
        ? [{ c, d, stesso: inCompetizione(c.id, competizione, girone) ? 0 : 1 }]
        : [];
    });
    return vicini.sort((a, b) => a.stesso - b.stesso || a.d - b.d)[0]?.c;
  }

  return (nome: string, competizione: string, girone: string): ClubRiconosciuto => {
    let trovati = perNome.get(chiave(nome)) ?? [];
    if (trovati.length > 1) trovati = trovati.filter((c) => inCompetizione(c.id, competizione, girone));
    if (trovati.length === 1) return { id: trovati[0].id, nome: trovati[0].nome };
    if (perNome.has(chiave(nome))) return { motivo: `Ci sono più club «${nome}»: controlla competizione e girone.` };
    const simile = piuSimile(chiave(nome), competizione, girone);
    return {
      motivo: simile
        ? `Il club «${nome}» non c’è nell’app. Il più simile è «${simile.nome}»: se è lui, correggi il file.`
        : `Il club «${nome}» non c’è nell’app.`,
    };
  };
}

// ---------------------------------------------------------------------------
// Persone
// ---------------------------------------------------------------------------

export const chiaveNome = (p: { nome: string; cognome: string }) => `${chiave(p.nome)}|${chiave(p.cognome)}`;

/** Gli id delle persone del catalogo con lo stesso nome e cognome. */
export function indicePersone(t: Tabelle) {
  const perNome = new Map<string, string[]>();
  for (const p of t.persone) perNome.set(chiaveNome(p), [...(perNome.get(chiaveNome(p)) ?? []), p.id]);
  return (p: { nome: string; cognome: string }): string[] => perNome.get(chiaveNome(p)) ?? [];
}

// ---------------------------------------------------------------------------
// Date e nazionalità
// ---------------------------------------------------------------------------

/** «AAAA-MM-GG», «GG/MM/AAAA» o data di Excel → «AAAA-MM-GG». `null` = scritta ma non valida. */
export function leggiData(v: Cella): string | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    const iso = v.toISOString().slice(0, 10);
    return dataValida(iso) ? iso : null;
  }
  const italiana = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  const iso = italiana ? `${italiana[3]}-${italiana[2].padStart(2, '0')}-${italiana[1].padStart(2, '0')}` : v;
  return dataValida(iso) ? iso : null;
}

/** Il nome del paese in italiano; i codici a due lettere si traducono. `undefined` = codice sconosciuto. */
export function leggiNazionalita(testo: string): string | undefined {
  if (!/^[A-Za-z]{2}$/.test(testo)) return testo;
  const codice = testo.toUpperCase();
  if (codice === 'ZZ') return undefined;
  return new Intl.DisplayNames(['it'], { type: 'region', fallback: 'none' }).of(codice);
}
