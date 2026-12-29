// I controlli e il contenuto delle proposte scritte a mano, sui club e le persone della semina.
import { describe, expect, it } from 'vitest';
import { applicaProposta, type Catalogo as CatalogoDominio } from '../coda/applica';
import { leggiContenuto, leggiFonte } from '../coda/contenuto';
import type { Proposta, PropostaNuova } from '../coda/tipi';
import { caricaDatiDemo } from '../data/caricaDemo';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import {
  bozzaVuota, NOTA_A_MANO, passiPer, primoIncompleto, RECAPITO, RUOLO_OCCUPATO, SERVE_LA_DATA_DEL_CAMBIO,
  SI_STA_LIBERANDO, SU_QUESTO_INCARICO, valuta, type Bozza, type Passo, type Valutazione,
} from './bozza';
import { preparaCatalogo } from './catalogo';
import { GIA_IN_CODA } from '../importazione/regole';

const tabelle = righeDaiJson();
const catalogo = (coda: Proposta[] = []) => preparaCatalogo(tabelle, coda);
const x = catalogo();

/** «Oggi» fisso: la data di verifica parte da qui. */
const OGGI = '2026-12-23';
const FONTE: Partial<Bozza> = { fonteTipo: 'comunicato', fonteUrl: 'https://www.club-esempio.it/nota', attendibilita: 'alta' };
const bozza = (b: Partial<Bozza>): Bozza => ({ ...bozzaVuota(OGGI), ...FONTE, ...b });
const controlla = (b: Partial<Bozza>, coda: Proposta[] = []) => valuta(bozza(b), catalogo(coda), OGGI);

const inAttesa = (p: PropostaNuova): Proposta =>
  ({ ...p, id: 'q', tipo: p.contenuto.tipo, stato: 'in-attesa', problemi: [], creataDa: 'u', creataIl: '2026-12-23T00:00:00Z' });

const blocchi = (v: Valutazione, passo: Passo) => v.esiti[passo].blocchi.map((b) => b.testo);

// Atalanta: il Direttore generale è libero. Monza: l'allenatore è inc-0105 (Silvia Galbiati).
const NUOVO: Partial<Bozza> = {
  tipo: 'nuovo-incarico', clubId: 'atalanta', ruoloId: 'direttore-generale', nuova: true, nome: ' Leonardo ',
  cognome: 'Bressanelli', nazionalita: 'IT',
};
const USCITA: Partial<Bozza> = { tipo: 'uscita', clubId: 'monza', incaricoId: 'inc-0105', data: '2026-12-10' };
const VACANTE: Partial<Bozza> = {
  tipo: 'ruolo-vacante', clubId: 'monza', ruoloId: 'allenatore', data: '2026-12-12', nota: 'Esonero',
};
const CAMBIO: Partial<Bozza> = {
  tipo: 'cambio-ruolo', clubId: 'monza', incaricoId: 'inc-0105', ruoloId: 'direttore-operativo', data: '2026-12-01',
};

/** La proposta deve avere la forma che la coda accetta e passare dal gemello della funzione di approvazione. */
function approva(p: PropostaNuova): CatalogoDominio {
  expect(leggiContenuto(p.contenuto.tipo, JSON.parse(JSON.stringify(p.contenuto))).problemi).toEqual([]);
  expect(leggiFonte(p.fonte).problemi).toEqual([]);
  const d = caricaDatiDemo();
  let n = 0;
  return applicaProposta(d, inAttesa(p), '2026-12-23', (k) => `${k}-x${++n}`);
}

describe('una proposta per tipo', () => {
  it('nuovo incarico con persona nuova', () => {
    const v = controlla(NUOVO);
    expect(v.proposta).toEqual({
      contenuto: {
        tipo: 'nuovo-incarico', prima: null,
        dopo: {
          persona: { nome: 'Leonardo', cognome: 'Bressanelli', nazionalita: 'Italia' },
          clubId: 'atalanta', ruoloId: 'direttore-generale', dalla: '2026-27',
        },
      },
      fonte: { tipo: 'comunicato', nome: 'club-esempio.it', url: 'https://www.club-esempio.it/nota', verificatoIl: OGGI },
      attendibilita: 'alta',
      nota: NOTA_A_MANO,
    });
    expect(approva(v.proposta!).incarichi).toHaveLength(caricaDatiDemo().incarichi.length + 1);
  });

  it('nuovo incarico con persona già in app, data di inizio e squadra seguita', () => {
    const v = controlla({
      tipo: 'nuovo-incarico', clubId: 'atalanta', ruoloId: 'scouting-settore-giovanile', qualifica: 'U17',
      personaId: 'p-0022', data: '2026-07-01',
    });
    expect(v.proposta?.contenuto).toEqual({
      tipo: 'nuovo-incarico', prima: null,
      dopo: {
        persona: { id: 'p-0022' }, clubId: 'atalanta', ruoloId: 'scouting-settore-giovanile', dalla: '2026-27',
        inizio: '2026-07-01', qualifica: 'U17',
      },
    });
    approva(v.proposta!);
  });

  it('uscita', () => {
    const v = controlla(USCITA);
    expect(v.proposta?.contenuto).toEqual({ tipo: 'uscita', prima: { incaricoId: 'inc-0105' }, dopo: { fine: '2026-12-10' } });
    expect(approva(v.proposta!).incarichi.find((i) => i.id === 'inc-0105')?.fine).toBe('2026-12-10');
  });

  it('ruolo vacante: chi c’è oggi lascia con la proposta', () => {
    const v = controlla(VACANTE);
    expect(v.proposta?.contenuto).toEqual({
      tipo: 'ruolo-vacante', prima: { incaricoId: 'inc-0105' },
      dopo: { clubId: 'monza', ruoloId: 'allenatore', stagione: '2026-27', dal: '2026-12-12', nota: 'Esonero' },
    });
    expect(v.esiti.dove.avvisi).toEqual(['Oggi c’è Silvia Galbiati: approvando, lascia il ruolo.']);
    expect(approva(v.proposta!).vacanti).toHaveLength(caricaDatiDemo().vacanti.length + 1);
  });

  it('cambio di ruolo', () => {
    const v = controlla(CAMBIO);
    expect(v.proposta?.contenuto).toEqual({
      tipo: 'cambio-ruolo', prima: { incaricoId: 'inc-0105' },
      dopo: { ruoloId: 'direttore-operativo', dalla: '2026-27', inizio: '2026-12-01' },
    });
    approva(v.proposta!);
  });

  it('senza data le date restano vuote', () => {
    expect(controlla({ ...VACANTE, data: '' }).proposta?.contenuto).toEqual(expect.objectContaining({
      dopo: { clubId: 'monza', ruoloId: 'allenatore', stagione: '2026-27', nota: 'Esonero' },
    }));
  });
});

describe('ruolo occupato', () => {
  const occupato: Partial<Bozza> = { ...NUOVO, clubId: 'monza', ruoloId: 'allenatore' };

  it('si dice al passo del ruolo, con la scorciatoia all’uscita di chi c’è', () => {
    const v = controlla(occupato);
    expect(v.esiti.dove.blocchi).toEqual([{
      testo: RUOLO_OCCUPATO('Silvia Galbiati'),
      uscita: { clubId: 'monza', incaricoId: 'inc-0105', nome: 'Silvia Galbiati' },
    }]);
    expect(v.proposta).toBeUndefined();
    expect(primoIncompleto(bozza(occupato), v)).toBe(passiPer('nuovo-incarico').indexOf('dove'));
  });

  it('se l’uscita è già in coda si aspetta, senza scorciatoia', () => {
    const uscita = inAttesa(controlla(USCITA).proposta!);
    expect(controlla(occupato, [uscita]).esiti.dove.blocchi).toEqual([{ testo: SI_STA_LIBERANDO }]);
  });

  it('anche per il cambio di ruolo', () => {
    // Monza ha già un presidente.
    const v = controlla({ ...CAMBIO, ruoloId: 'presidente' });
    expect(v.esiti.persona.blocchi[0].uscita?.clubId).toBe('monza');
  });

  it('in un ruolo con più persone i nomi convivono', () => {
    expect(controlla({ ...NUOVO, ruoloId: 'co-presidente' }).proposta).toBeDefined();
  });
});

describe('persona nuova o già in app', () => {
  it('con lo stesso nome di una persona in app si sceglie quella', () => {
    const [p] = tabelle.persone;
    const v = controlla({ ...NUOVO, nome: p.nome, cognome: p.cognome });
    expect(blocchi(v, 'persona')).toEqual(['C’è già una persona con questo nome: sceglila tra quelle in app.']);
  });

  it('nome e cognome obbligatori; più nomi insieme no', () => {
    expect(controlla({ ...NUOVO, nome: '  ', cognome: '' }).esiti.persona.manca).toEqual(['il nome', 'il cognome']);
    expect(blocchi(controlla({ ...NUOVO, cognome: 'Bressanelli / Rossi' }), 'persona')[0]).toContain('una riga per persona');
  });

  it('la stessa persona nuova già in coda per un altro ruolo', () => {
    const coda = [inAttesa(controlla(NUOVO).proposta!)];
    const v = controlla({ ...NUOVO, ruoloId: 'direttore-operativo' }, coda);
    expect(blocchi(v, 'persona')[0]).toContain('due persone');
  });

  it('chi è già in carica in quel ruolo', () => {
    const scout = tabelle.incarichi.find((i) => i.ruolo_id === 'scouting-prima-squadra' && !i.fine && !i.alla)!;
    const v = controlla({ ...NUOVO, nuova: false, clubId: scout.club_id, ruoloId: scout.ruolo_id, personaId: scout.persona_id });
    expect(blocchi(v, 'persona')).toEqual(['È già in carica in questo ruolo.']);
  });

  it('senza persona non si va avanti', () => {
    expect(controlla({ ...NUOVO, nuova: false }).esiti.persona.manca).toEqual(['la persona']);
  });
});

describe('fonte', () => {
  it('senza indirizzo vale solo la conferma interna', () => {
    expect(controlla({ ...NUOVO, fonteUrl: '' }).esiti.fonte.manca).toEqual(['l’indirizzo della fonte']);
    expect(controlla({ ...NUOVO, fonteTipo: 'conferma-interna', fonteUrl: '' }).proposta?.fonte)
      .toEqual({ tipo: 'conferma-interna', nome: 'Conferma interna del team', verificatoIl: OGGI });
  });

  it('tipo e attendibilità obbligatori; l’indirizzo dev’essere completo', () => {
    const v = controlla({ ...NUOVO, fonteTipo: undefined, attendibilita: undefined });
    expect(v.esiti.fonte.manca).toEqual(['il tipo di fonte', 'l’attendibilità']);
    expect(blocchi(controlla({ ...NUOVO, fonteUrl: 'club-esempio.it/nota' }), 'fonte')[0]).toContain('https://');
  });

  it('il nome scritto a mano vale', () => {
    expect(controlla({ ...NUOVO, fonteNome: 'Gazzetta di prova' }).proposta?.fonte.nome).toBe('Gazzetta di prova');
  });
});

describe('nessun recapito', () => {
  // Spezzati apposta: il test «nessun recapito» legge anche questo file.
  const telefono = ['333', '1234567'].join(' ');
  const email = ['nome.cognome', 'esempio.it'].join('@');

  it.each([
    ['persona', { ...NUOVO, nome: telefono }],
    ['persona', { ...NUOVO, cognome: email }],
    ['persona', { ...NUOVO, nazionalita: telefono }],
    ['date', { ...VACANTE, nota: `Chiamare il ${telefono}` }],
    ['fonte', { ...NUOVO, fonteNome: `Sentito ${email}` }],
  ] as [Passo, Partial<Bozza>][])('in un campo libero (%s) blocca', (passo, b) => {
    const v = controlla(b);
    expect(blocchi(v, passo)).toContain(RECAPITO);
    expect(v.proposta).toBeUndefined();
  });

  it('nemmeno come indirizzo per scrivere a qualcuno', () => {
    const v = controlla({ ...NUOVO, fonteUrl: `https://${['t', 'me'].join('.')}/qualcuno` });
    expect(blocchi(v, 'fonte')[0]).toContain('per scrivere a qualcuno');
  });
});

describe('date', () => {
  it('uscita: la data di fine serve, e non si inventa', () => {
    const v = controlla({ ...USCITA, data: '' });
    expect(v.esiti.date.manca).toEqual(['la data di fine']);
    expect(v.proposta).toBeUndefined();
  });

  it.each([
    [{ ...USCITA, data: '2027-08-01' }, 'viene dopo la stagione'],
    [{ ...USCITA, data: '2010-01-01' }, 'non va d’accordo'],
    [{ ...VACANTE, data: '2026-05-01' }, 'non cade nella stagione'],
    [{ ...NUOVO, data: '2027-08-01' }, 'viene dopo la stagione'],
    [{ ...CAMBIO, data: '2010-01-01' }, 'prima dell’inizio'],
  ] as [Partial<Bozza>, string][])('incoerenti con la stagione', (b, atteso) => {
    expect(blocchi(controlla(b), 'date').join(' ')).toContain(atteso);
  });

  it('cambio senza data su un incarico iniziato in questa stagione: la data serve', () => {
    const t = {
      ...tabelle,
      incarichi: tabelle.incarichi.map((i) => (i.id === 'inc-0105' ? { ...i, dalla: '2026-27', inizio: null } : i)),
    };
    const v = valuta(bozza({ ...CAMBIO, data: '' }), preparaCatalogo(t, []), OGGI);
    expect(v.esiti.date.manca).toEqual([SERVE_LA_DATA_DEL_CAMBIO]);
  });
});

describe('contro la coda', () => {
  it.each([NUOVO, USCITA, VACANTE, CAMBIO])('la stessa proposta è «già in coda»', (b) => {
    const prima = controlla(b).proposta!;
    const v = controlla(b, [inAttesa(prima)]);
    expect(v.giaInCoda).toBe(true);
    expect(v.proposta).toBeUndefined();
    expect(v.passi.flatMap((p) => blocchi(v, p))).toEqual([GIA_IN_CODA]);
  });

  it('uscita con un’altra data, e cambio su un incarico che ha già un’uscita in coda', () => {
    const coda = [inAttesa(controlla(USCITA).proposta!)];
    expect(blocchi(controlla({ ...USCITA, data: '2026-12-11' }, coda), 'date')[0]).toContain('un’altra data');
    expect(blocchi(controlla(CAMBIO, coda), 'persona')).toContain(SU_QUESTO_INCARICO);
  });

  it('un vacante con l’uscita in coda non richiude l’incarico', () => {
    const coda = [inAttesa(controlla(USCITA).proposta!)];
    const v = controlla(VACANTE, coda);
    expect(v.proposta?.contenuto).toMatchObject({ tipo: 'ruolo-vacante', prima: {} });
    expect(v.esiti.dove.avvisi).toEqual(['Approva prima l’uscita (in coda).']);
  });

  it('un altro nome per un ruolo singolo già proposto', () => {
    const coda = [inAttesa(controlla(NUOVO).proposta!)];
    const v = controlla({ ...NUOVO, nome: 'Anna', cognome: 'Seconda' }, coda);
    expect(blocchi(v, 'dove')[0]).toContain('un’altra proposta per questo ruolo');
  });
});

describe('cosa offre il catalogo', () => {
  it('i club della stagione, per nome; i ruoli del club; i titolari con nome e ruolo', () => {
    expect(x.cercaClub('monz')[0]).toMatchObject({ id: 'monza', nome: 'Monza' });
    expect(x.cercaClub('')).toEqual([]);
    expect(x.ruoliDelClub('monza').map((r) => r.id)).toContain('allenatore');
    expect(x.titolari('monza').find((t) => t.id === 'inc-0105')).toMatchObject({
      nome: 'Silvia Galbiati', dettaglio: 'Allenatore prima squadra',
    });
  });

  it('il vacante ha un passo in meno: non c’è una persona', () => {
    expect(passiPer('ruolo-vacante')).toEqual(['tipo', 'dove', 'date', 'fonte', 'riepilogo']);
    expect(passiPer('uscita')).toEqual(['tipo', 'dove', 'persona', 'date', 'fonte', 'riepilogo']);
  });
});

describe('data di verifica e campi facoltativi', () => {
  it('parte da oggi, si può cambiare, non può mancare né stare nel futuro', () => {
    expect(bozzaVuota(OGGI).verificatoIl).toBe(OGGI);
    expect(controlla({ ...NUOVO, verificatoIl: '2026-12-01' }).proposta?.fonte.verificatoIl).toBe('2026-12-01');
    expect(controlla({ ...NUOVO, verificatoIl: '' }).esiti.fonte.manca).toEqual(['la data di verifica']);
    expect(blocchi(controlla({ ...NUOVO, verificatoIl: '2026-12-24' }), 'fonte')).toEqual(['La data di verifica è nel futuro.']);
  });

  it('qualifica ufficiale, area e responsabile entrano nella proposta, puliti', () => {
    const v = controlla({ ...NUOVO, dicitura: '  General   Manager ', area: 'IT, Spagna', responsabile: 'Roberto Sormani' });
    expect(v.proposta?.contenuto).toMatchObject({
      dopo: { dicitura: 'General Manager', area: ['Italia', 'Spagna'], responsabile: 'Roberto Sormani' },
    });
    expect(v.esiti.persona.avvisi).toEqual([]);
    const creato = approva(v.proposta!).incarichi.at(-1)!;
    expect(creato).toMatchObject({ dicitura: 'General Manager', area: ['Italia', 'Spagna'], verificatoIl: OGGI });
  });

  it('valgono anche nel cambio di ruolo', () => {
    expect(controlla({ ...CAMBIO, dicitura: 'COO' }).proposta?.contenuto).toMatchObject({ dopo: { dicitura: 'COO' } });
  });

  it('un responsabile che non è nel club si avvisa senza fermare; un recapito blocca', () => {
    const v = controlla({ ...NUOVO, responsabile: 'Nessuno Inventato' });
    expect(v.esiti.persona.avvisi.join()).toContain('Nessuno Inventato');
    expect(v.proposta).toBeDefined();
    expect(blocchi(controlla({ ...NUOVO, responsabile: ['333', '1234567'].join(' ') }), 'persona')).toEqual([RECAPITO]);
  });
});
