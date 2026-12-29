// L'approvazione in memoria (gemello della funzione SQL) e la coda in memoria: cosa scrive nel catalogo,
// cosa rifiuta, e che dopo un'approvazione Novità ricava il Cambio da sola.
import { describe, expect, it } from 'vitest';
import { nomeCompleto } from '../domain/etichette';
import { ricavaCambi } from '../domain/novita';
import { costruisciOrganigramma } from '../domain/organigramma';
import { leggiContenuto, leggiFonte } from './contenuto';
import { applicaProposta, type Catalogo } from './applica';
import { catalogoDiProva, indiceDelCatalogo, proposta } from './catalogoDiProva';
import { CodaInMemoria } from './codaInMemoria';
import { ErroreCoda, type CodiceErrore } from './errori';
import type { Proposta } from './tipi';

const OGGI = '2026-12-13';
let n = 0;
const genera = (prefisso: string) => `${prefisso}-${++n}`;
const applica = (c: Catalogo, p: Proposta) => applicaProposta(c, p, OGGI, genera);
const rifiuta = (c: Catalogo, p: Proposta, codice: CodiceErrore) => {
  try { applica(c, p); } catch (e) { expect(e).toBeInstanceOf(ErroreCoda); expect((e as ErroreCoda).codice).toBe(codice); return; }
  throw new Error(`Doveva essere rifiutata con «${codice}»`);
};

/** Cosa si vede nell'organigramma di un club per un ruolo: «vacante», i nomi dei titolari, oppure niente. */
function postoNellOrganigramma(c: Catalogo, clubId: string, ruoloId: string): string | undefined {
  const i = indiceDelCatalogo(c);
  const aree = costruisciOrganigramma({
    ruoli: i.ruoli, competizione: i.competizioni[0], stagione: i.stagione,
    incarichi: i.incarichi.filter((x) => x.clubId === clubId), vacanti: i.vacanti.filter((x) => x.clubId === clubId),
    persona: (id) => i.personaPerId.get(id),
  });
  const posto = aree.flatMap((a) => a.posti).find((p) => p.ruolo.id === ruoloId);
  if (!posto) return undefined;
  return posto.stato.tipo === 'vacante' ? 'vacante' : posto.stato.voci.map((v) => nomeCompleto(v.persona)).join(', ');
}

const nuovo = (dopo: object, altro: Partial<Proposta> = {}) =>
  proposta('p', { tipo: 'nuovo-incarico', prima: null, dopo: { persona: { id: 'a' }, clubId: 'y', ruoloId: 'direttore-generale', dalla: '2026-27', ...dopo } as never }, altro);

describe('nuovo incarico', () => {
  it('con persona e fonte nuove crea tutto, con la data di verifica di oggi e l’attendibilità della proposta', () => {
    const prima = catalogoDiProva();
    const dopo = applica(prima, nuovo(
      { persona: { nome: 'Nina', cognome: 'Zeta', nazionalita: 'Italia' }, inizio: '2026-12-05' },
      { fonte: { tipo: 'sito-ufficiale', nome: 'Sito', url: 'sito.example' }, attendibilita: 'media' },
    ));
    const persona = dopo.persone.find((p) => p.cognome === 'Zeta');
    expect(persona).toMatchObject({ nome: 'Nina', nazionalita: 'Italia' });
    const incarico = dopo.incarichi.at(-1)!;
    expect(incarico).toMatchObject({
      personaId: persona!.id, clubId: 'y', ruoloId: 'direttore-generale', dalla: '2026-27', inizio: '2026-12-05',
      verificatoIl: OGGI, attendibilita: 'media',
    });
    expect(incarico.alla).toBeUndefined();
    expect(dopo.fonti.find((f) => f.id === incarico.fonteId)).toMatchObject({ nome: 'Sito', tipo: 'sito-ufficiale', indirizzo: 'sito.example' });
    // L'originale non si tocca.
    expect(prima.incarichi).toHaveLength(2);
    expect(prima.persone).toHaveLength(3);
  });

  it('riusa la fonte uguale invece di duplicarla', () => {
    const c = catalogoDiProva();
    const dopo = applica(c, nuovo({}, { fonte: { tipo: 'comunicato', nome: 'Comunicato di prova', url: 'fonte.prova' } }));
    expect(dopo.fonti).toHaveLength(1);
    expect(dopo.incarichi.at(-1)!.fonteId).toBe('f');
  });

  it('la Conferma interna è una fonte senza indirizzo', () => {
    const dopo = applica(catalogoDiProva(), nuovo({}, { fonte: { tipo: 'conferma-interna', nome: 'Conferma interna del team' } }));
    const f = dopo.fonti.at(-1)!;
    expect(f).toMatchObject({ tipo: 'conferma-interna', nome: 'Conferma interna del team' });
    expect(f.indirizzo).toBeUndefined();
  });

  it('toglie il Ruolo vacante dello stesso club, ruolo e stagione (un nome e un vacante insieme non sono ammessi)', () => {
    const c = catalogoDiProva();
    c.vacanti = [
      { id: 'v1', clubId: 'y', ruoloId: 'direttore-generale', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-01' },
      { id: 'v2', clubId: 'x', ruoloId: 'direttore-generale', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-01' },
    ];
    expect(applica(c, nuovo({})).vacanti.map((v) => v.id)).toEqual(['v2']);
  });

  it('ruolo non multiplo già occupato: rifiutato, senza scritture', () => {
    const c = catalogoDiProva();
    const istantanea = structuredClone(c);
    rifiuta(c, nuovo({ persona: { nome: 'Nina', cognome: 'Zeta' }, clubId: 'x', ruoloId: 'direttore-sportivo' },
      { fonte: { tipo: 'sito-ufficiale', nome: 'Sito mai visto', url: 'sito.example' } }), 'ruolo-occupato');
    expect(c).toEqual(istantanea);
  });

  it('un incarico concluso (con fine, o con stagione finale passata) non occupa il ruolo', () => {
    const c = catalogoDiProva();
    c.incarichi = [{ ...c.incarichi[0], fine: '2026-09-30', alla: '2026-27' }];
    expect(() => applica(c, nuovo({ clubId: 'x', ruoloId: 'direttore-sportivo' }))).not.toThrow();
    c.incarichi = [{ ...c.incarichi[0], alla: '2025-26' }];
    expect(() => applica(c, nuovo({ clubId: 'x', ruoloId: 'direttore-sportivo' }))).not.toThrow();
  });

  it('ruolo multiplo: più titolari, con la squadra seguita', () => {
    let c = catalogoDiProva();
    for (const persona of ['a', 'b']) {
      c = applica(c, nuovo({ persona: { id: persona }, clubId: 'x', ruoloId: 'scouting-prima-squadra', qualifica: 'U17' }));
    }
    expect(c.incarichi.filter((i) => i.ruoloId === 'scouting-prima-squadra')).toHaveLength(2);
    expect(c.incarichi.at(-1)!.qualifica).toBe('U17');
  });

  it.each<[string, object, CodiceErrore]>([
    ['club inesistente', { clubId: 'nessuno' }, 'club-non-trovato'],
    ['ruolo inesistente', { ruoloId: 'nessuno' }, 'ruolo-non-trovato'],
    ['persona inesistente', { persona: { id: 'nessuno' } }, 'persona-non-trovata'],
    ['squadra seguita in un ruolo che non la prevede', { qualifica: 'U17' }, 'contenuto-non-valido'],
  ])('%s', (_caso, dopo, codice) => {
    rifiuta(catalogoDiProva(), nuovo(dopo), codice);
  });
});

describe('uscita', () => {
  const uscita = (dopo: object, incaricoId = 'i-ds-x') => proposta('u', { tipo: 'uscita', prima: { incaricoId }, dopo: { fine: '2026-12-10', ...dopo } as never });

  it('chiude l’incarico con fine e stagione finale, con la fonte nuova', () => {
    const dopo = applica(catalogoDiProva(), uscita({}));
    expect(dopo.incarichi.find((i) => i.id === 'i-ds-x')).toMatchObject({ fine: '2026-12-10', alla: '2026-27', verificatoIl: OGGI });
    expect(dopo.fonti.at(-1)).toMatchObject({ nome: 'Comunicato del club' });
    expect(dopo.incarichi.find((i) => i.id === 'i-ds-x')!.fonteId).toBe(dopo.fonti.at(-1)!.id);
  });

  it.each<[string, object, string, CodiceErrore]>([
    ['incarico inesistente', {}, 'nessuno', 'incarico-non-trovato'],
    ['fine prima dell’inizio dell’incarico', { fine: '2026-07-15' }, 'i-all-x', 'contenuto-non-valido'],
  ])('%s', (_caso, dopo, id, codice) => rifiuta(catalogoDiProva(), uscita(dopo, id), codice));

  it('un incarico già concluso non si conclude due volte', () => {
    const c = applica(catalogoDiProva(), uscita({}));
    rifiuta(c, uscita({}), 'incarico-gia-concluso');
  });
});

describe('ruolo vacante', () => {
  const vacante = (dopo: object, prima: object = {}) =>
    proposta('v', { tipo: 'ruolo-vacante', prima, dopo: { clubId: 'x', ruoloId: 'allenatore', stagione: '2026-27', dal: '2026-12-10', ...dopo } as never });

  it('con chi lascia ancora in carica: chiude il suo incarico e scrive il Vacante', () => {
    const dopo = applica(catalogoDiProva(), vacante({ nota: 'Esonero' }, { incaricoId: 'i-all-x' }));
    expect(dopo.incarichi.find((i) => i.id === 'i-all-x')).toMatchObject({ fine: '2026-12-10', alla: '2026-27' });
    expect(dopo.vacanti).toEqual([expect.objectContaining({ clubId: 'x', ruoloId: 'allenatore', stagione: '2026-27', dal: '2026-12-10', nota: 'Esonero', verificatoIl: OGGI })]);
  });

  it('se il ruolo ha ancora un titolare e la proposta non dice chi lascia: rifiutato', () => {
    rifiuta(catalogoDiProva(), vacante({}), 'ruolo-con-titolare');
  });

  it('già vacante: rifiutato; incarico di un altro ruolo: rifiutato', () => {
    rifiuta(applica(catalogoDiProva(), vacante({}, { incaricoId: 'i-all-x' })), vacante({}, { incaricoId: 'i-all-x' }), 'vacante-gia-presente');
    rifiuta(catalogoDiProva(), vacante({}, { incaricoId: 'i-ds-x' }), 'contenuto-non-valido');
  });

  it('un ruolo senza titolare diventa vacante senza toccare gli incarichi', () => {
    const c = catalogoDiProva();
    const dopo = applica(c, vacante({ clubId: 'y', ruoloId: 'direttore-generale' }));
    expect(dopo.incarichi).toEqual(c.incarichi);
    expect(dopo.vacanti).toHaveLength(1);
  });
});

describe('cambio di ruolo', () => {
  const cambio = (dopo: object, incaricoId = 'i-ds-x') =>
    proposta('c', { tipo: 'cambio-ruolo', prima: { incaricoId }, dopo: { ruoloId: 'direttore-generale', dalla: '2026-27', ...dopo } as never });

  it('con la data esatta chiude il vecchio incarico quel giorno e apre il nuovo, per la stessa persona e lo stesso club', () => {
    const dopo = applica(catalogoDiProva(), cambio({ inizio: '2026-10-15' }));
    expect(dopo.incarichi.find((i) => i.id === 'i-ds-x')).toMatchObject({ fine: '2026-10-15', alla: '2026-27' });
    expect(dopo.incarichi.at(-1)).toMatchObject({ personaId: 'b', clubId: 'x', ruoloId: 'direttore-generale', dalla: '2026-27', inizio: '2026-10-15' });
  });

  it('senza data non se ne inventa una: il vecchio finisce con la stagione prima', () => {
    const c = catalogoDiProva();
    c.incarichi[0] = { ...c.incarichi[0], dalla: '2024-25' };
    const dopo = applica(c, cambio({}));
    const vecchio = dopo.incarichi.find((i) => i.id === 'i-ds-x')!;
    expect(vecchio.alla).toBe('2025-26');
    expect(vecchio.fine).toBeUndefined();
    expect(dopo.incarichi.at(-1)!.inizio).toBeUndefined();
  });

  it('senza data, un incarico iniziato in questa stagione non può finire la stagione prima: rifiutato', () => {
    rifiuta(catalogoDiProva(), cambio({}, 'i-all-x'), 'contenuto-non-valido');
  });

  it('verso un ruolo occupato nel club: rifiutato, e il vecchio incarico resta com’era', () => {
    const c = catalogoDiProva();
    const istantanea = structuredClone(c);
    rifiuta(c, cambio({ ruoloId: 'allenatore', inizio: '2026-10-15' }), 'ruolo-occupato');
    expect(c).toEqual(istantanea);
  });

  it('verso lo stesso ruolo: rifiutato', () => {
    rifiuta(catalogoDiProva(), cambio({ ruoloId: 'direttore-sportivo', inizio: '2026-10-15' }), 'contenuto-non-valido');
  });
});

describe('regole comuni', () => {
  it('«Da verificare» e attendibilità mancante non entrano nel catalogo', () => {
    rifiuta(catalogoDiProva(), nuovo({}, { attendibilita: 'da-verificare' }), 'da-verificare');
    rifiuta(catalogoDiProva(), nuovo({}, { attendibilita: undefined }), 'da-verificare');
  });

  it('una proposta già decisa non si approva', () => {
    rifiuta(catalogoDiProva(), nuovo({}, { stato: 'approvata' }), 'non-in-attesa');
  });

  it('senza contenuto leggibile o senza fonte non si approva', () => {
    rifiuta(catalogoDiProva(), nuovo({}, { contenuto: undefined, problemi: ['Manca la persona.'] }), 'contenuto-non-valido');
    rifiuta(catalogoDiProva(), nuovo({}, { fonte: undefined }), 'fonte-mancante');
  });
});

describe('coda in memoria', () => {
  const coda = (proposte: Proposta[], opzioni = {}) =>
    new CodaInMemoria({ catalogo: catalogoDiProva(), proposte, utenteId: 'utente-1', oggi: OGGI, ...opzioni });

  it('elenca dalla più recente, con i riferimenti per i nomi e l’utente che guarda', async () => {
    const vecchia = proposta('vecchia', { tipo: 'uscita', prima: { incaricoId: 'i-ds-x' }, dopo: { fine: '2026-12-10' } }, { creataIl: '2026-12-01T10:00:00Z' });
    const recente = nuovo({}, { id: 'recente', creataIl: '2026-12-12T10:00:00Z' });
    const dati = await coda([vecchia, recente]).leggi();
    expect(dati.proposte.map((p) => p.id)).toEqual(['recente', 'vecchia']);
    expect(dati.utenteId).toBe('utente-1');
    expect(dati.riferimenti.persona('b')).toMatchObject({ cognome: 'Beta' });
    expect(dati.riferimenti.incarico('i-ds-x')).toMatchObject({ personaId: 'b', clubId: 'x' });
  });

  it('approva: scrive nel catalogo, segna la proposta approvata con chi, quando e la nota', async () => {
    const c = coda([nuovo({ inizio: '2026-12-05' }, { id: 'p1' })]);
    await c.approva('p1', '  Visto il comunicato ');
    expect(c.proposte[0]).toMatchObject({ stato: 'approvata', decisaIl: OGGI, decisaDa: 'utente-1', nota: 'Visto il comunicato' });
    expect(c.catalogo.incarichi).toHaveLength(3);
    await expect(c.approva('p1')).rejects.toMatchObject({ codice: 'non-in-attesa' });
    expect(c.catalogo.incarichi).toHaveLength(3);
  });

  it('un’approvazione che fallisce non cambia né il catalogo né la proposta', async () => {
    const c = coda([nuovo({ clubId: 'x', ruoloId: 'direttore-sportivo' }, { id: 'p1' })]);
    const prima = structuredClone(c.catalogo);
    await expect(c.approva('p1')).rejects.toMatchObject({ codice: 'ruolo-occupato' });
    expect(c.catalogo).toEqual(prima);
    expect(c.proposte[0].stato).toBe('in-attesa');
  });

  it('scarta: la proposta passa tra le decise e il catalogo non cambia', async () => {
    const c = coda([nuovo({}, { id: 'p1' })]);
    const prima = structuredClone(c.catalogo);
    await c.scarta('p1', 'Doppione');
    expect(c.proposte[0]).toMatchObject({ stato: 'scartata', nota: 'Doppione' });
    expect(c.catalogo).toEqual(prima);
    expect(await c.inAttesa()).toBe(0);
  });

  it('«Conferma come…» cambia l’attendibilità, e poi si può approvare', async () => {
    const c = coda([nuovo({}, { id: 'p1', attendibilita: 'da-verificare' })]);
    await expect(c.approva('p1')).rejects.toMatchObject({ codice: 'da-verificare' });
    await c.confermaAttendibilita('p1', 'media');
    await c.approva('p1');
    expect(c.catalogo.incarichi.at(-1)!.attendibilita).toBe('media');
  });

  it('un Collaboratore non decide e non vede la coda', async () => {
    const c = coda([nuovo({}, { id: 'p1' })], { puoDecidere: false });
    await expect(c.approva('p1')).rejects.toMatchObject({ codice: 'non-autorizzato' });
    await expect(c.scarta('p1')).rejects.toMatchObject({ codice: 'non-autorizzato' });
    expect((await c.leggi()).proposte).toEqual([]);
    expect(await c.inAttesa()).toBe(0);
  });

  it('senza rete ogni chiamata fallisce', async () => {
    const c = coda([nuovo({}, { id: 'p1' })]);
    c.rete = false;
    await expect(c.leggi()).rejects.toMatchObject({ codice: 'rete' });
    await expect(c.approva('p1')).rejects.toMatchObject({ codice: 'rete' });
  });
});

describe('dopo l’approvazione Novità mostra il Cambio (i Cambi non sono una tabella)', () => {
  const cambiDi = (c: CodaInMemoria) => ricavaCambi(indiceDelCatalogo(c.catalogo), OGGI);
  const coda = (p: Proposta) => new CodaInMemoria({ catalogo: catalogoDiProva(), proposte: [p], utenteId: 'u', oggi: OGGI });

  it('nuovo incarico', async () => {
    const c = coda(nuovo({ persona: { nome: 'Nina', cognome: 'Zeta' }, inizio: '2026-12-05' }, { id: 'p1' }));
    expect(cambiDi(c).filter((x) => x.tipo === 'nuovo-incarico' && x.persona?.cognome === 'Zeta')).toHaveLength(0);
    await c.approva('p1');
    const cambio = cambiDi(c).find((x) => x.tipo === 'nuovo-incarico' && x.persona?.cognome === 'Zeta');
    expect(cambio).toMatchObject({ data: '2026-12-05', ruoloId: 'direttore-generale', club: { id: 'y' } });
  });

  it('uscita', async () => {
    const c = coda(proposta('p1', { tipo: 'uscita', prima: { incaricoId: 'i-ds-x' }, dopo: { fine: '2026-12-10' } }));
    await c.approva('p1');
    expect(cambiDi(c).find((x) => x.tipo === 'uscita')).toMatchObject({ data: '2026-12-10', persona: { cognome: 'Beta' }, ruoloId: 'direttore-sportivo' });
  });

  it('ruolo vacante: l’uscita di chi lascia e il Vacante sono due Cambi', async () => {
    const c = coda(proposta('p1', { tipo: 'ruolo-vacante', prima: { incaricoId: 'i-all-x' }, dopo: { clubId: 'x', ruoloId: 'allenatore', stagione: '2026-27', dal: '2026-12-10' } }));
    await c.approva('p1');
    // (L'arrivo di Carlo Gamma ad agosto era già un Cambio: qui si guarda ciò che l'approvazione aggiunge.)
    const nuovi = cambiDi(c).filter((x) => x.ruoloId === 'allenatore' && x.tipo !== 'nuovo-incarico');
    expect(nuovi.map((x) => x.tipo).sort()).toEqual(['ruolo-vacante', 'uscita']);
    expect(nuovi.every((x) => x.data === '2026-12-10')).toBe(true);
  });

  it('cambio di ruolo con la data: un solo Cambio, con il ruolo di prima', async () => {
    const c = coda(proposta('p1', { tipo: 'cambio-ruolo', prima: { incaricoId: 'i-ds-x' }, dopo: { ruoloId: 'direttore-generale', dalla: '2026-27', inizio: '2026-12-02' } }));
    await c.approva('p1');
    const dellaPersona = cambiDi(c).filter((x) => x.persona?.cognome === 'Beta');
    expect(dellaPersona).toHaveLength(1);
    expect(dellaPersona[0]).toMatchObject({ tipo: 'cambio-ruolo', ruoloId: 'direttore-generale', ruoloPrecedenteId: 'direttore-sportivo', data: '2026-12-02' });
  });

  it('una proposta scartata non cambia niente', async () => {
    const c = coda(nuovo({ persona: { nome: 'Nina', cognome: 'Zeta' }, inizio: '2026-12-05' }, { id: 'p1' }));
    const prima = cambiDi(c).length;
    await c.scarta('p1');
    expect(cambiDi(c)).toHaveLength(prima);
  });

  it('l’organigramma del club mostra il nuovo titolare (e non più il Vacante)', async () => {
    const c = coda(nuovo({ persona: { nome: 'Nina', cognome: 'Zeta' }, inizio: '2026-12-05' }, { id: 'p1' }));
    c.catalogo.vacanti = [{ id: 'v1', clubId: 'y', ruoloId: 'direttore-generale', stagione: '2026-27', fonteId: 'f', verificatoIl: '2026-12-01' }];
    expect(postoNellOrganigramma(c.catalogo, 'y', 'direttore-generale')).toBe('vacante');
    await c.approva('p1');
    expect(postoNellOrganigramma(c.catalogo, 'y', 'direttore-generale')).toBe('Nina Zeta');
  });
});

describe('data di verifica e campi facoltativi', () => {
  const nuovo = proposta('n', {
    tipo: 'nuovo-incarico', prima: null,
    dopo: {
      persona: { id: 'a' }, clubId: 'y', ruoloId: 'direttore-generale', dalla: '2026-27',
      dicitura: 'General Manager', area: ['Italia'], responsabile: 'Bruno Beta',
    },
  }, { fonte: { tipo: 'comunicato', nome: 'Comunicato del club', url: 'club.example/c', verificatoIl: '2026-11-28' } });
  const genera = (k: string) => `${k}-nuovo`;

  it('la data è quella della fonte e i campi restano sull’incarico', () => {
    const c = applicaProposta(catalogoDiProva(), nuovo, '2026-12-20', genera);
    expect(c.incarichi.at(-1)).toMatchObject(
      { verificatoIl: '2026-11-28', dicitura: 'General Manager', area: ['Italia'], responsabile: 'Bruno Beta' });
    expect(c.fonti.at(-1)).not.toHaveProperty('verificatoIl');
  });

  it('una data di verifica nel futuro si rifiuta', () => {
    expect(() => applicaProposta(catalogoDiProva(), nuovo, '2026-11-27', genera)).toThrow('nel futuro');
  });

  it('la coda legge i tre campi e la data, e rifiuta forme sbagliate', () => {
    expect(leggiContenuto('nuovo-incarico', nuovo.contenuto).contenuto).toEqual(nuovo.contenuto);
    expect(leggiFonte(nuovo.fonte).fonte).toEqual(nuovo.fonte);
    expect(leggiFonte({ ...nuovo.fonte, verificatoIl: '28/11/2026' }).problemi).toEqual(['La data di verifica non è valida.']);
    const sbagliato = { prima: null, dopo: { ...nuovo.contenuto!.dopo, area: 'Italia' } };
    expect(leggiContenuto('nuovo-incarico', sbagliato).problemi).toEqual(['L’area geografica deve essere un elenco.']);
  });
});
