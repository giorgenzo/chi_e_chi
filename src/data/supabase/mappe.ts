// Dalle righe del database alla forma `DatiDemo`, la stessa che usa la demo.
// Un valore `null` diventa un campo assente; `false` e liste vuote pure, dove il dominio li omette.
import type { DatiDemo } from '../formatoFile';
import { ErroreDati } from './errori';
import type { Tabelle } from './righe';

/** Toglie i campi senza valore. */
function compatta<T extends object>(x: T): { [K in keyof T]: Exclude<T[K], null> } {
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== null && v !== undefined)) as
    { [K in keyof T]: Exclude<T[K], null> };
}

/** La stagione più recente tra le Partecipazioni: lo schema non dice quale sia quella corrente. */
export function stagioneCorrente(partecipazioni: Tabelle['partecipazioni']): string {
  const ultima = partecipazioni.map((p) => p.stagione).sort().at(-1);
  if (!ultima) throw new ErroreDati('Nessuna partecipazione: non si può sapere la stagione corrente.');
  return ultima;
}

export function componiDaRighe(t: Tabelle): DatiDemo {
  return {
    stagione: stagioneCorrente(t.partecipazioni),
    paesi: t.paesi.map((p) => ({ id: p.id, nome: p.nome, ordine: p.ordine })),
    competizioni: t.competizioni.map((c) => compatta({
      id: c.id,
      paeseId: c.paese_id,
      nome: c.nome,
      livello: c.livello,
      squadraGiovanilePrincipale: c.squadra_giovanile_principale,
      squadreGiovanili: c.squadre_giovanili ?? undefined,
      gironi: t.gironi
        .filter((g) => g.competizione_id === c.id)
        .map((g) => compatta({ id: g.id, nome: g.nome, incluso: g.incluso, zone: g.zone ?? undefined })),
      zone: c.zone,
    })),
    ruoli: t.ruoli.map((r) => compatta({
      id: r.id,
      nome: r.nome,
      area: r.area,
      multiplo: r.multiplo,
      ordine: r.ordine,
      competizioni: r.competizioni ?? undefined,
      fuoriStandard: r.fuori_standard || undefined,
      inRigaDi: r.in_riga_di ?? undefined,
      conQualifica: r.con_qualifica || undefined,
      areaPredefinita: r.area_predefinita ?? undefined,
    })),
    club: t.club.map((c) => compatta({
      id: c.id,
      nome: c.nome,
      citta: c.citta,
      paeseId: c.paese_id,
      colori: c.colori ?? undefined,
      sigla: c.sigla ?? undefined,
    })),
    partecipazioni: t.partecipazioni.map((p) => compatta({
      clubId: p.club_id,
      competizioneId: p.competizione_id,
      stagione: p.stagione,
      gironeId: p.girone_id ?? undefined,
    })),
    classifiche: t.classifiche.map((c) => compatta({
      competizioneId: c.competizione_id,
      stagione: c.stagione,
      gironeId: c.girone_id ?? undefined,
      righe: t.righe_classifica
        .filter((r) => r.classifica_id === c.id)
        .sort((a, b) => a.posizione - b.posizione)
        .map((r) => ({ clubId: r.club_id, posizione: r.posizione, punti: r.punti, giocate: r.giocate })),
      attribuzione: compatta({
        fonte: c.fonte,
        titolo: c.titolo,
        url: c.url,
        revid: c.revid ?? undefined,
        dataVersione: c.data_versione,
        licenza: c.licenza,
        licenzaUrl: c.licenza_url,
        segnaposto: c.segnaposto || undefined,
      }),
    })),
    // La nazionalità è nel database ma il dominio non la conosce ancora: si ignora.
    persone: t.persone.map((p) => compatta({
      id: p.id,
      nome: p.nome,
      cognome: p.cognome,
      profili: p.profili.length > 0 ? p.profili : undefined,
    })),
    // «conferma-interna» non è un TipoFonte del dominio e non ha indirizzo: la Fonte resta (il pannello
    // Fonte dell'Incarico deve aprirsi), con il tipo così com'è e nessun link.
    fonti: t.fonti.map((f) => ({
      id: f.id,
      nome: f.nome,
      tipo: f.tipo as Exclude<typeof f.tipo, 'conferma-interna'>,
      indirizzo: f.indirizzo ?? '',
    })),
    incarichi: t.incarichi.map((i) => compatta({
      id: i.id,
      personaId: i.persona_id,
      clubId: i.club_id,
      ruoloId: i.ruolo_id,
      dalla: i.dalla,
      alla: i.alla ?? undefined,
      inizio: i.inizio ?? undefined,
      fine: i.fine ?? undefined,
      qualifica: i.qualifica ?? undefined,
      dicitura: i.dicitura ?? undefined,
      area: i.area_competenza ?? undefined,
      responsabile: i.responsabile ?? undefined,
      fonteId: i.fonte_id,
      verificatoIl: i.verificato_il,
      attendibilita: i.attendibilita,
    })),
    vacanti: t.ruoli_vacanti.map((v) => compatta({
      id: v.id,
      clubId: v.club_id,
      ruoloId: v.ruolo_id,
      stagione: v.stagione,
      fonteId: v.fonte_id,
      verificatoIl: v.verificato_il,
      nota: v.nota ?? undefined,
      dal: v.dal ?? undefined,
    })),
    carriere: t.periodi_calciatore.map((c) => ({
      id: c.id,
      personaId: c.persona_id,
      clubId: c.club_id,
      dalla: c.dalla,
      alla: c.alla,
      fonteId: c.fonte_id,
      verificatoIl: c.verificato_il,
      attendibilita: c.attendibilita,
    })),
  };
}
