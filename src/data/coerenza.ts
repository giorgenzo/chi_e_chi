import { TIPI_ZONA } from '../domain/etichette';
import { costruisciOrganigramma, postiDellaRiga } from '../domain/organigramma';
import { inStagione, stagioneDellaData, stagioneValida } from '../domain/stagioni';
import type { Attendibilita, Zona } from '../domain/types';
import type { DatiDemo } from './formatoFile';

const ATTENDIBILITA: Attendibilita[] = ['alta', 'media', 'fonti-discordanti'];
const SOLO_DATA = /^\d{4}-\d{2}-\d{2}$/;
/** Lo Storico degli incarichi parte dal 2016-17, le carriere da calciatore dal 1995-96. */
const PRIMA_STAGIONE_INCARICHI = '2016-17';
const PRIMA_STAGIONE_CARRIERE = '1995-96';

/**
 * Controlla che i dati della demo stiano in piedi. Restituisce l'elenco dei problemi (vuoto = tutto ok).
 * La usano i test (3 club in F1, 50 club in F2c) e serve a chiunque cambi i file JSON.
 */
export function verificaCoerenza(d: DatiDemo): string[] {
  const errori: string[] = [];
  const err = (m: string) => errori.push(m);

  const ids = <T extends { id: string }>(nome: string, elenco: T[]) => {
    const m = new Map<string, T>();
    for (const x of elenco) {
      if (m.has(x.id)) err(`${nome}: id ripetuto "${x.id}"`);
      m.set(x.id, x);
    }
    return m;
  };
  const paesi = ids('paesi', d.paesi);
  const competizioni = ids('competizioni', d.competizioni);
  const ruoli = ids('ruoli', d.ruoli);
  const club = ids('club', d.club);
  const persone = ids('persone', d.persone);
  const fonti = ids('fonti', d.fonti);
  ids('incarichi', d.incarichi);
  ids('vacanti', d.vacanti);
  ids('carriere', d.carriere);

  if (!stagioneValida(d.stagione)) err(`stagione corrente non valida: "${d.stagione}"`);

  // Zone: solo i 4 tipi, posizioni sensate, nessuna sovrapposizione.
  const controllaZone = (dove: string, zone: Zona[]) => {
    const ordinate = [...zone].sort((a, b) => a.da - b.da);
    ordinate.forEach((z, i) => {
      if (!TIPI_ZONA.includes(z.tipo)) err(`${dove}: zona di tipo non ammesso "${z.tipo}"`);
      if (!(z.da >= 1 && z.a >= z.da)) err(`${dove}: zona ${z.tipo} con posizioni non valide (${z.da}-${z.a})`);
      if (i > 0 && z.da <= ordinate[i - 1].a) err(`${dove}: zone sovrapposte (${ordinate[i - 1].tipo} e ${z.tipo})`);
    });
  };
  for (const c of d.competizioni) {
    if (!paesi.has(c.paeseId)) err(`competizione ${c.id}: paese inesistente "${c.paeseId}"`);
    controllaZone(`competizione ${c.id}`, c.zone);
    for (const g of c.gironi) if (g.zone) controllaZone(`competizione ${c.id} girone ${g.id}`, g.zone);
    if (!d.ruoli.some((r) => !r.competizioni || r.competizioni.includes(c.id))) err(`competizione ${c.id}: nessun ruolo nell'organigramma`);
  }

  // Ruoli che stanno nella riga di un altro: il principale esiste, è nella stessa area e viene prima.
  for (const r of d.ruoli.filter((x) => x.inRigaDi !== undefined)) {
    const principale = ruoli.get(r.inRigaDi!);
    if (!principale || principale.inRigaDi !== undefined || principale.area !== r.area || principale.ordine >= r.ordine) {
      err(`ruolo ${r.id}: non può stare nella riga di "${r.inRigaDi}"`);
    }
  }

  for (const c of d.club) if (!paesi.has(c.paeseId)) err(`club ${c.id}: paese inesistente "${c.paeseId}"`);

  // Partecipazioni: un solo campionato per club e stagione, girone coerente con la competizione.
  const partecipazione = new Map<string, DatiDemo['partecipazioni'][number]>();
  for (const p of d.partecipazioni) {
    const c = competizioni.get(p.competizioneId);
    if (!club.has(p.clubId)) err(`partecipazione: club inesistente "${p.clubId}"`);
    if (!c) { err(`partecipazione ${p.clubId}: competizione inesistente "${p.competizioneId}"`); continue; }
    if (c.gironi.length > 0 && !c.gironi.some((g) => g.id === p.gironeId)) err(`partecipazione ${p.clubId}: girone mancante o inesistente in ${c.id}`);
    if (c.gironi.length === 0 && p.gironeId) err(`partecipazione ${p.clubId}: ${c.id} non ha gironi`);
    const chiave = `${p.clubId}|${p.stagione}`;
    if (partecipazione.has(chiave)) err(`club ${p.clubId}: più partecipazioni nella stagione ${p.stagione}`);
    partecipazione.set(chiave, p);
  }

  // Classifiche: posizioni 1…N, club che partecipano davvero, attribuzione completa.
  for (const k of d.classifiche) {
    const dove = `classifica ${k.competizioneId}${k.gironeId ? ` girone ${k.gironeId}` : ''}`;
    const c = competizioni.get(k.competizioneId);
    if (!c) { err(`${dove}: competizione inesistente`); continue; }
    const g = c.gironi.find((x) => x.id === k.gironeId);
    if (c.gironi.length > 0 && !g) err(`${dove}: girone inesistente`);
    if (g && !g.incluso) err(`${dove}: il girone è segnato come non incluso`);
    // Posizioni come nella fonte: a pari punti possono ripetersi (1, 2, 2, 4).
    const inOrdine = [...k.righe].sort((a, b) => a.posizione - b.posizione);
    const pari = (i: number) => i > 0 && inOrdine[i].posizione === inOrdine[i - 1].posizione;
    if (inOrdine.some((r, i) => pari(i) && r.punti !== inOrdine[i - 1].punti)) err(`${dove}: posizione ripetuta a punti diversi`);
    if (!k.attribuzione.segnaposto && inOrdine.some((r, i) => r.posizione !== i + 1 && !pari(i))) err(`${dove}: le posizioni non vanno da 1 a ${inOrdine.length}`);
    for (const r of k.righe) {
      const p = partecipazione.get(`${r.clubId}|${k.stagione}`);
      if (!p || p.competizioneId !== k.competizioneId || p.gironeId !== k.gironeId) err(`${dove}: ${r.clubId} non partecipa a questa competizione o girone`);
    }
    const a = k.attribuzione;
    if (!a.fonte || !a.titolo || !a.url.startsWith('https://') || !a.licenza || !a.dataVersione) err(`${dove}: attribuzione incompleta`);
  }

  // Date esatte degli incarichi (`inizio`, `fine`): formato, ordine, stagione, nessuna data futura.
  // «Oggi» dei dati è l'istantanea più recente (come `dataRiferimento()` del servizio dati).
  const riferimento = d.classifiche.map((k) => k.attribuzione.dataVersione.slice(0, 10)).sort().at(-1);
  const controllaDate = (i: DatiDemo['incarichi'][number]) => {
    const dove = `incarico ${i.id}`;
    for (const [nome, data] of [['inizio', i.inizio], ['fine', i.fine]] as const) {
      if (data === undefined) continue;
      if (!SOLO_DATA.test(data) || stagioneDellaData(data) === undefined) { err(`${dove}: ${nome} non è una data valida ("${data}")`); continue; }
      if (riferimento && data > riferimento) err(`${dove}: ${nome} (${data}) è dopo la data di riferimento dei dati (${riferimento})`);
      if (i.verificatoIl.slice(0, 10) < data) err(`${dove}: verificato (${i.verificatoIl.slice(0, 10)}) prima di ${nome} (${data})`);
    }
    if (i.inizio && i.fine && i.fine < i.inizio) err(`${dove}: fine prima di inizio`);
    if (i.inizio && stagioneDellaData(i.inizio) !== i.dalla) err(`${dove}: inizio ${i.inizio} fuori dalla prima stagione ${i.dalla}`);
    if (i.fine && (i.alla === undefined || stagioneDellaData(i.fine) !== i.alla)) err(`${dove}: fine ${i.fine} fuori dall'ultima stagione ${i.alla ?? '(assente)'}`);
  };

  // Incarichi: ogni incarico ha persona, club, ruolo, fonte e attendibilità.
  const attuali = new Map<string, string[]>();
  for (const i of d.incarichi) {
    const dove = `incarico ${i.id}`;
    if (!persone.has(i.personaId)) err(`${dove}: persona inesistente`);
    if (!club.has(i.clubId)) err(`${dove}: club inesistente`);
    if (!ruoli.has(i.ruoloId)) err(`${dove}: ruolo inesistente`);
    if (!i.fonteId || !fonti.has(i.fonteId)) err(`${dove}: senza fonte`);
    if (!ATTENDIBILITA.includes(i.attendibilita)) err(`${dove}: senza attendibilità valida`);
    // La qualifica (squadra seguita) esiste solo nei ruoli che la prevedono.
    if (i.qualifica !== undefined) {
      if (!i.qualifica.trim()) err(`${dove}: qualifica vuota`);
      if (ruoli.has(i.ruoloId) && !ruoli.get(i.ruoloId)!.conQualifica) err(`${dove}: il ruolo ${i.ruoloId} non prevede una qualifica`);
    }
    if (!i.verificatoIl) err(`${dove}: senza data di verifica`);
    if (!stagioneValida(i.dalla) || (i.alla !== undefined && (!stagioneValida(i.alla) || i.alla < i.dalla))) err(`${dove}: stagioni non valide`);
    if (i.dalla < PRIMA_STAGIONE_INCARICHI || i.dalla > d.stagione) err(`${dove}: prima stagione ${i.dalla} fuori dallo Storico`);
    controllaDate(i);
    // Chi ha lasciato nella stagione (con `fine`) non è più in carica: può essere già altrove.
    if (!i.fine && inStagione(d.stagione, i.dalla, i.alla)) attuali.set(i.personaId, [...(attuali.get(i.personaId) ?? []), i.id]);
  }
  for (const [personaId, elenco] of attuali) {
    if (elenco.length > 1) err(`persona ${personaId}: ${elenco.length} incarichi attuali (${elenco.join(', ')})`);
  }

  // Nello stesso ruolo e club, chi ha lasciato non può finire dopo l'inizio di chi è subentrato.
  for (const ex of d.incarichi.filter((i) => i.fine)) {
    for (const nuovo of d.incarichi) {
      if (nuovo === ex || nuovo.fine || !nuovo.inizio) continue;
      if (nuovo.clubId !== ex.clubId || nuovo.ruoloId !== ex.ruoloId) continue;
      if (ex.fine && ex.fine > nuovo.inizio) err(`club ${ex.clubId} / ${ex.ruoloId}: ${ex.id} finisce (${ex.fine}) dopo l'inizio di ${nuovo.id} (${nuovo.inizio})`);
    }
  }

  for (const v of d.vacanti) {
    if (!club.has(v.clubId)) err(`vacante ${v.id}: club inesistente`);
    if (!ruoli.has(v.ruoloId)) err(`vacante ${v.id}: ruolo inesistente`);
    if (!fonti.has(v.fonteId)) err(`vacante ${v.id}: senza fonte`);
    // Nei dati della demo un ruolo vacante dice sempre da quando.
    if (v.dal === undefined) err(`vacante ${v.id}: senza la data "dal"`);
    else if (!SOLO_DATA.test(v.dal) || stagioneDellaData(v.dal) !== v.stagione) err(`vacante ${v.id}: "dal" non valida per la stagione ${v.stagione} ("${v.dal}")`);
    else if (riferimento && v.dal > riferimento) err(`vacante ${v.id}: "dal" (${v.dal}) è dopo la data di riferimento dei dati (${riferimento})`);
    // Un incarico concluso (con `fine`) non occupa il ruolo: è proprio chi l'ha lasciato scoperto.
    const occupato = d.incarichi.some((i) =>
      i.clubId === v.clubId && i.ruoloId === v.ruoloId && !i.fine && inStagione(v.stagione, i.dalla, i.alla));
    if (occupato) err(`vacante ${v.id}: il ruolo ${v.ruoloId} di ${v.clubId} ha anche un nome`);
  }

  for (const c of d.carriere) {
    if (!persone.has(c.personaId)) err(`carriera ${c.id}: persona inesistente`);
    if (!club.has(c.clubId)) err(`carriera ${c.id}: club inesistente`);
    if (!fonti.has(c.fonteId)) err(`carriera ${c.id}: senza fonte`);
    if (!ATTENDIBILITA.includes(c.attendibilita)) err(`carriera ${c.id}: senza attendibilità valida`);
    if (!stagioneValida(c.dalla) || !stagioneValida(c.alla) || c.alla < c.dalla ||
      c.dalla < PRIMA_STAGIONE_CARRIERE || c.alla > d.stagione) err(`carriera ${c.id}: stagioni non valide (${c.dalla} - ${c.alla})`);
  }

  // Organigramma di ogni club della stagione: ogni ruolo che compare ha persone sensate.
  for (const p of d.partecipazioni.filter((x) => x.stagione === d.stagione)) {
    const competizione = competizioni.get(p.competizioneId);
    if (!competizione) continue;
    const aree = costruisciOrganigramma({
      ruoli: d.ruoli, competizione, stagione: d.stagione,
      incarichi: d.incarichi.filter((i) => i.clubId === p.clubId),
      vacanti: d.vacanti.filter((v) => v.clubId === p.clubId),
      persona: (id) => persone.get(id),
    });
    for (const { posti } of aree) {
      for (const { ruolo, stato } of posti.flatMap(postiDellaRiga)) {
        if (stato.tipo !== 'nome') continue;
        const dove = `organigramma ${p.clubId} / ${ruolo.id}`;
        if (stato.voci.length === 0) err(`${dove}: stato "nome" senza persone`);
        if (stato.discordanti && stato.voci.length < 2) err(`${dove}: Fonti discordanti con un solo nome`);
        if (!ruolo.multiplo && stato.voci.length > 1 && !stato.voci.every((v) => v.incarico.attendibilita === 'fonti-discordanti')) {
          err(`${dove}: più persone in un ruolo singolo senza Fonti discordanti`);
        }
      }
    }
  }

  return errori;
}
