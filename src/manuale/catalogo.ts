// Ciò che il modulo chiede al catalogo e alla coda così come sono adesso (le stesse letture dell'import).
import type { ContenutoProposta, Proposta } from '../coda/tipi';
import { creaRiferimenti, type Riferimenti } from '../coda/servizio';
import { stagioneCorrente } from '../data/supabase/mappe';
import type { RigheTabelle, Tabelle } from '../data/supabase/righe';
import { etichettaCompetizione } from '../domain/etichette';
import { contenutiInAttesa, inCarica, nomeRuoloNelClub } from '../importazione/regole';
import { indicePersone } from '../importazione/riconoscimento';
import { punteggio } from '../lib/ricerca';

export type RigaIncarico = RigheTabelle['incarichi'];
export type RigaRuolo = RigheTabelle['ruoli'];

export interface Scelta {
  id: string;
  nome: string;
  dettaglio: string;
}

/** Un titolare di oggi, da scegliere per un'uscita o un cambio di ruolo. */
export interface Titolare extends Scelta {
  incarico: RigaIncarico;
}

export interface Catalogo {
  stagione: string;
  inAttesa: ContenutoProposta[];
  club(id: string): Scelta | undefined;
  cercaClub(testo: string): Scelta[];
  persona(id: string): { nome: string; cognome: string } | undefined;
  cercaPersone(testo: string): Scelta[];
  /** La voce di una persona, con gli incarichi di oggi. */
  schedaPersona(id: string): Scelta | undefined;
  omonimi(p: { nome: string; cognome: string }): string[];
  ruolo(id: string): RigaRuolo | undefined;
  nomeRuolo(ruoloId: string, clubId: string): string;
  /** I ruoli che esistono nella competizione del club, in ordine di organigramma. */
  ruoliDelClub(clubId: string): RigaRuolo[];
  incarico(id: string): RigaIncarico | undefined;
  incarichi(clubId: string, ruoloId: string): RigaIncarico[];
  titolari(clubId: string): Titolare[];
  vacante(clubId: string, ruoloId: string): boolean;
  nomeDi(incarico: RigaIncarico): string;
  /** Per il riepilogo «prima → dopo», con i nomi dei ruoli di quel club. */
  riferimenti(clubId: string): Riferimenti;
}

const QUANTI = 8;

function cerca<T extends Scelta>(elenco: T[], testo: string): T[] {
  return elenco
    .flatMap((voce) => {
      const p = punteggio(testo, voce.nome);
      return p === null ? [] : [{ voce, p }];
    })
    .sort((a, b) => a.p - b.p || a.voce.nome.localeCompare(b.voce.nome, 'it'))
    .slice(0, QUANTI)
    .map((x) => x.voce);
}

export function preparaCatalogo(t: Tabelle, proposte: Proposta[]): Catalogo {
  const stagione = stagioneCorrente(t.partecipazioni);
  const persone = new Map(t.persone.map((p) => [p.id, p]));
  const ruoli = new Map(t.ruoli.map((r) => [r.id, r]));
  const incarichi = new Map(t.incarichi.map((i) => [i.id, i]));
  const competizioni = new Map(t.competizioni.map((c) => [c.id, c]));
  const omonimi = indicePersone(t);

  // Solo i club di quest'anno: sono quelli con una scheda nell'app.
  const partecipazioni = new Map(t.partecipazioni.filter((p) => p.stagione === stagione).map((p) => [p.club_id, p]));
  const club: Scelta[] = t.club.flatMap((c) => {
    const p = partecipazioni.get(c.id);
    const competizione = p && competizioni.get(p.competizione_id);
    if (!p || !competizione) return [];
    const girone = t.gironi.find((g) => g.competizione_id === p.competizione_id && g.id === p.girone_id);
    return [{ id: c.id, nome: c.nome, dettaglio: etichettaCompetizione(competizione, girone) }];
  });
  const clubPerId = new Map(club.map((c) => [c.id, c]));

  const nomeRuolo = (ruoloId: string, clubId: string) => {
    const r = ruoli.get(ruoloId);
    return r ? nomeRuoloNelClub(t, stagione, r, clubId) : 'Ruolo non trovato';
  };
  const nomeDi = (i: RigaIncarico) => {
    const p = persone.get(i.persona_id);
    return p ? `${p.nome} ${p.cognome}` : 'un’altra persona';
  };

  let elencoPersone: Map<string, Scelta> | undefined;
  const tuttePersone = () => (elencoPersone ??= new Map(t.persone.map((p) => {
    const oggi = inCarica(t.incarichi.filter((i) => i.persona_id === p.id), stagione)
      .map((i) => `${nomeRuolo(i.ruolo_id, i.club_id)} · ${clubPerId.get(i.club_id)?.nome ?? 'altro club'}`);
    return [p.id, { id: p.id, nome: `${p.nome} ${p.cognome}`, dettaglio: oggi.join(', ') || 'Nessun incarico oggi' }];
  })));

  return {
    stagione,
    inAttesa: contenutiInAttesa(proposte),
    club: (id) => clubPerId.get(id),
    cercaClub: (testo) => cerca(club, testo),
    persona: (id) => persone.get(id),
    cercaPersone: (testo) => (testo.trim() ? cerca([...tuttePersone().values()], testo) : []),
    schedaPersona: (id) => tuttePersone().get(id),
    omonimi,
    ruolo: (id) => ruoli.get(id),
    nomeRuolo,
    ruoliDelClub(clubId) {
      const competizione = partecipazioni.get(clubId)?.competizione_id;
      return t.ruoli
        .filter((r) => !r.competizioni || (competizione !== undefined && r.competizioni.includes(competizione)))
        .sort((a, b) => a.area.localeCompare(b.area) || a.ordine - b.ordine);
    },
    incarico: (id) => incarichi.get(id),
    incarichi: (clubId, ruoloId) => t.incarichi.filter((i) => i.club_id === clubId && i.ruolo_id === ruoloId),
    titolari(clubId) {
      const posizione = (i: RigaIncarico) => {
        const r = ruoli.get(i.ruolo_id);
        return r ? `${r.area}|${String(r.ordine).padStart(4, '0')}` : '';
      };
      return inCarica(t.incarichi.filter((i) => i.club_id === clubId), stagione)
        .sort((a, b) => posizione(a).localeCompare(posizione(b)) || nomeDi(a).localeCompare(nomeDi(b), 'it'))
        .map((i) => ({
          id: i.id,
          nome: nomeDi(i),
          dettaglio: [nomeRuolo(i.ruolo_id, i.club_id), i.qualifica].filter(Boolean).join(' · '),
          incarico: i,
        }));
    },
    vacante: (clubId, ruoloId) =>
      t.ruoli_vacanti.some((v) => v.club_id === clubId && v.ruolo_id === ruoloId && v.stagione === stagione),
    nomeDi,
    riferimenti: (clubId) => creaRiferimenti({
      persone: t.persone,
      club: t.club,
      ruoli: t.ruoli.map((r) => ({ id: r.id, nome: nomeRuolo(r.id, clubId) })),
      incarichi: t.incarichi.map((i) => ({
        id: i.id, personaId: i.persona_id, clubId: i.club_id, ruoloId: i.ruolo_id,
        ...(i.qualifica ? { qualifica: i.qualifica } : {}),
      })),
    }),
  };
}
