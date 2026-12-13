import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { caricaDatiDemo } from '../../data/caricaDemo';
import type { RiferimentoFonte, SchedaClub } from '../../data/DataService';
import { DemoDataService } from '../../data/DemoDataService';
import type { AreaOrganigramma, PostoOrganigramma, StatoRuolo, VoceIncarico } from '../../domain/organigramma';
import type { Area, Attendibilita, Incarico, Ruolo } from '../../domain/types';
import { posizioneIn } from '../../lib/listaScheda';
import type { Pannello, StatoNav } from '../../lib/navigazione';
import {
  pannelloElenco, passoIndietro, postoDelPannello, rigaInVista, tabAttiva, testoAggiornato, testoClassifica, testoIndicatore,
} from './logica';
import { BarraSfoglia, CorpoScheda, ElencoPersone, RuoliArea, type Sfoglia } from './VistaScheda';

const ORA = new Date('2026-12-08T12:00:00Z');

// ---------------------------------------------------------------------------
// Dati di prova scritti qui (persone di fantasia), indipendenti dal generatore
// ---------------------------------------------------------------------------

const ruolo = (id: string, nome: string, area: Area, multiplo = false): Ruolo => ({ id, nome, area, multiplo, ordine: 1 });

let n = 0;
const voce = (nome: string, cognome: string, attendibilita: Attendibilita = 'alta'): VoceIncarico => {
  n++;
  return {
    persona: { id: `p${n}`, nome, cognome },
    incarico: {
      id: `i${n}`, personaId: `p${n}`, clubId: 'club-prova', ruoloId: 'r', dalla: '2026-27',
      fonteId: 'f', verificatoIl: '2026-12-05', attendibilita,
    },
  };
};
const conNome = (voci: VoceIncarico[]): StatoRuolo =>
  ({ tipo: 'nome', voci, discordanti: voci.some((v) => v.incarico.attendibilita === 'fonti-discordanti') });
const posto = (r: Ruolo, stato: StatoRuolo, etichetta = r.nome): PostoOrganigramma => ({ ruolo: r, etichetta, stato });

const VACANTE = {
  id: 'vac-prova', clubId: 'club-prova', ruoloId: 'allenatore-giovanile', stagione: '2026-27',
  fonteId: 'f', verificatoIl: '2026-12-04', nota: 'Esonero, sostituto non ancora annunciato',
};

const primaSquadra: PostoOrganigramma[] = [
  posto(ruolo('presidente', 'Presidente / CEO', 'prima-squadra'), conNome([voce('Aldo', 'Esempio', 'alta')])),
  posto(ruolo('direttore-sportivo', 'Direttore sportivo', 'prima-squadra'), conNome([voce('Bruno', 'Fittizio', 'media')])),
  posto(ruolo('scouting-prima-squadra', 'Scouting', 'prima-squadra', true), conNome([
    voce('Carlo', 'Primo'), voce('Dario', 'Secondo'), voce('Elio', 'Terzo'), voce('Fabio', 'Quarto'), voce('Gino', 'Quinto'),
  ])),
  posto(ruolo('allenatore', 'Allenatore prima squadra', 'prima-squadra'),
    conNome([voce('Ivo', 'Contrasto', 'fonti-discordanti'), voce('Leo', 'Disaccordo', 'fonti-discordanti')])),
];
const settoreGiovanile: PostoOrganigramma[] = [
  posto(ruolo('responsabile-settore-giovanile', 'Responsabile settore giovanile', 'settore-giovanile'), conNome([voce('Olga', 'Responsabile')])),
  posto(ruolo('scouting-settore-giovanile', 'Scouting', 'settore-giovanile', true), conNome([voce('Mario', 'Uno'), voce('Nino', 'Due')])),
  posto(ruolo('allenatore-giovanile', 'Allenatore {squadraGiovanile}', 'settore-giovanile'),
    { tipo: 'vacante', vacante: VACANTE }, 'Allenatore Juniores Nazionale U19'),
];
const organigramma: AreaOrganigramma[] = [
  { area: 'prima-squadra', posti: primaSquadra },
  { area: 'settore-giovanile', posti: settoreGiovanile },
];

const schedaProva = {
  club: { id: 'club-prova', nome: 'Società Sportiva Dilettantistica Esempio', citta: 'Prova', paeseId: 'it' },
  etichetta: 'Serie D Girone A',
  classifica: { posizione: 3, punti: 26 },
  organigramma,
  ultimaVerifica: '2026-12-05T10:30:00.000Z',
} as unknown as SchedaClub;

const SFOGLIA: Sfoglia = { indice: 2, totale: 18, etichetta: 'Serie D Girone A', precedente: 'b', successivo: 'd' };

const nulla = () => {};
const html = (el: ReactElement) => renderToStaticMarkup(el);
const corpo = (tab: Area, s: Sfoglia = SFOGLIA, scheda = schedaProva) => html(
  <CorpoScheda scheda={scheda} sfoglia={s} tab={tab} ora={ORA}
    onTab={nulla} onPrecedente={nulla} onSuccessivo={nulla} onFonte={nulla} onProfilo={nulla} onElenco={nulla} />,
);
/** Testo visibile, senza tag. */
const testo = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Tutti gli elementi React (anche annidati) con una certa proprietà, senza disegnarli. */
function elementi(nodo: ReactNode, filtro: (props: Record<string, unknown>) => boolean): ReactElement<Record<string, unknown>>[] {
  const trovati: ReactElement<Record<string, unknown>>[] = [];
  const visita = (x: ReactNode) => {
    if (Array.isArray(x)) { x.forEach(visita); return; }
    if (!isValidElement<Record<string, unknown>>(x)) return;
    if (filtro(x.props)) trovati.push(x);
    visita(x.props.children as ReactNode);
  };
  visita(nodo);
  return trovati;
}

// ---------------------------------------------------------------------------

describe('scheda club: patron, co-presidenti e squadra seguita (F3c, F3e)', () => {
  const conQualifica = (nome: string, cognome: string, qualifica?: string, att: Attendibilita = 'alta'): VoceIncarico => {
    const v = voce(nome, cognome, att);
    return qualifica ? { ...v, incarico: { ...v.incarico, qualifica } } : v;
  };
  const presidente = ruolo('presidente', 'Presidente', 'prima-squadra');
  const coPresidente = { ...ruolo('co-presidente', 'Co-presidente', 'prima-squadra', true), inRigaDi: 'presidente' };
  const patron = { ...ruolo('patron', 'Patron', 'prima-squadra'), inRigaDi: 'presidente' };
  const dg = { ...ruolo('direttore-generale', 'Direttore generale', 'prima-squadra'), fuoriStandard: true };
  const scoutGio = { ...ruolo('scouting-settore-giovanile', 'Scouting', 'settore-giovanile', true), conQualifica: true };
  const altre = { ...ruolo('allenatore-altra-squadra-giovanile', 'Allenatore squadra giovanile', 'settore-giovanile', true), fuoriStandard: true, conQualifica: true };
  const scheda = (prima: PostoOrganigramma[], giovanile: PostoOrganigramma[]) => ({
    ...schedaProva, organigramma: [{ area: 'prima-squadra', posti: prima }, { area: 'settore-giovanile', posti: giovanile }],
  }) as unknown as SchedaClub;

  const elenco = (p: PostoOrganigramma) => testo(html(<ElencoPersone posto={p} onFonte={nulla} onProfilo={nulla} />));
  const uno = (r: Ruolo, nome: string, cognome: string) => posto(r, conNome([voce(nome, cognome)]));

  it('co-presidente e patron: in riga solo il Presidente con l\'indicatore; nell\'elenco ciascuno con la sua etichetta', () => {
    const p = { ...uno(presidente, 'Aldo', 'Esempio'), inPiu: [uno(coPresidente, 'Bea', 'Finta'), uno(patron, 'Cino', 'Prova')] };
    const h = corpo('prima-squadra', SFOGLIA, scheda([p], []));
    expect(testo(h)).toContain('Presidente Aldo Esempio +2');
    expect(testo(h)).not.toContain('Finta');
    expect(testo(h)).not.toContain('Patron');
    expect(h).toContain('aria-label="Presidente: altre 2 persone. Apri l&#x27;elenco completo"');
    expect(elenco(p)).toBe('Presidente Aldo Esempio Co-presidente Bea Finta Patron Cino Prova');
    expect(elenco(p)).not.toContain('·');
  });

  it('senza Presidente la riga mostra il ruolo vero', () => {
    const solo = corpo('prima-squadra', SFOGLIA, scheda([uno(patron, 'Cino', 'Prova')], []));
    expect(testo(solo)).toContain('Patron Cino Prova');
    expect(testo(solo)).not.toContain('Presidente');
    expect(solo).not.toContain('indicatore-persone');
    const due = corpo('prima-squadra', SFOGLIA, scheda([{ ...uno(coPresidente, 'Bea', 'Finta'), inPiu: [uno(patron, 'Cino', 'Prova')] }], []));
    expect(testo(due)).toContain('Co-presidente Bea Finta +1');
    expect(testo(due)).not.toContain('Patron');
  });

  it('indicatore e nome sono due tasti affiancati: uno apre l\'elenco, l\'altro il profilo', () => {
    const p = { ...uno(presidente, 'Aldo', 'Esempio'), inPiu: [uno(patron, 'Cino', 'Prova')] };
    const h = corpo('prima-squadra', SFOGLIA, scheda([p], []));
    expect(h).toMatch(/<div class="riga con-altri nome"><button type="button" class="apri" aria-label="Presidente: Aldo Esempio\. Apri il profilo">/);
    expect(h).toContain('aria-label="Presidente: un&#x27;altra persona. Apri l&#x27;elenco completo"');
    const aperte: string[] = [];
    const elenchi: PostoOrganigramma[] = [];
    const [riga] = elementi(RuoliArea({ area: 'prima-squadra', posti: [p], onFonte: nulla, onProfilo: (x) => aperte.push(x), onElenco: (x) => elenchi.push(x) }),
      (x) => !!x.altri);
    (riga.props.onApri as () => void)();
    expect(aperte).toHaveLength(1);
    expect(elenchi).toEqual([]);
    (riga.props.altri as { onApri: () => void }).onApri();
    expect(elenchi).toEqual([p]);
    expect(aperte).toHaveLength(1);
  });

  it('Fonti discordanti sul Presidente: il patron non è una delle alternative e si conta a parte', () => {
    const h = corpo('prima-squadra', SFOGLIA, scheda([{
      ...posto(presidente, conNome([voce('Ivo', 'Contrasto', 'fonti-discordanti'), voce('Leo', 'Disaccordo', 'fonti-discordanti')])),
      inPiu: [uno(patron, 'Cino', 'Prova')],
    }], []));
    expect(testo(h)).toContain('Ivo Contrasto o Leo Disaccordo Fonti discordanti +1');
    expect(testo(h)).not.toContain('Cino');
  });

  it('un "Prima: …" del patron si legge nell\'elenco, sotto il patron', () => {
    const ex = voce('Ugo', 'Uscente');
    const precedente = { ...ex, incarico: { ...ex.incarico, alla: '2026-27', fine: '2026-09-10' } };
    const p = { ...uno(presidente, 'Aldo', 'Esempio'), inPiu: [{ ...uno(patron, 'Cino', 'Prova'), precedente }] };
    expect(elenco(p)).toContain('Patron Cino Prova Prima: Ugo Uscente, fino al 10/09/2026');
  });

  it('un ruolo senza dato non ha riga; con il dato sì, e la riga apre la fonte', () => {
    const senza = corpo('prima-squadra', SFOGLIA, scheda([posto(presidente, conNome([voce('Aldo', 'Esempio')]))], []));
    expect(senza).not.toContain('Direttore generale');
    const con = corpo('prima-squadra', SFOGLIA, scheda([
      posto(presidente, conNome([voce('Aldo', 'Esempio')])), posto(dg, conNome([voce('Dina', 'Generale')])),
    ], []));
    expect(testo(con)).toContain('Direttore generale Dina Generale');
    expect(con).toMatch(/<button[^>]*class="riga tocco nome"[^>]*aria-label="Direttore generale: Dina Generale/);
  });

  it('scout e allenatori delle altre squadre giovanili: una riga, poi nell\'elenco ciascuno con la sua squadra', () => {
    const sc = posto(scoutGio, conNome([conQualifica('Nino', 'Due'), conQualifica('Mario', 'Uno', 'U17')]));
    const al = posto(altre, conNome([conQualifica('Oreste', 'Terzo', 'U17'), conQualifica('Pino', 'Quarto', 'U16'), conQualifica('Rino', 'Quinto', 'U15')]));
    const h = corpo('settore-giovanile', SFOGLIA, scheda([], [sc, al]));
    expect(testo(h)).toContain('Scouting Nino Due +1');
    expect(testo(h)).toContain('Allenatore squadra giovanile Oreste Terzo · U17 +2');
    expect(testo(h)).not.toContain('Pino');
    expect(elenco(sc)).toContain('Scouting Mario Uno · U17');
    expect(elenco(al)).toContain('Allenatore squadra giovanile Pino Quarto · U16');
    expect(elenco(al)).toContain('Allenatore squadra giovanile Rino Quinto · U15');
  });
});

describe('scheda club: gli stati dei ruoli', () => {
  const prima = corpo('prima-squadra');
  const giovanile = corpo('settore-giovanile');

  it('accanto al nome nessuna etichetta Alta o Media: stanno nel pannello Fonte', () => {
    expect(testo(prima)).toContain('Presidente / CEO Aldo Esempio');
    expect(testo(prima)).toContain('Direttore sportivo Bruno Fittizio Scouting');
    expect(prima + giovanile).not.toMatch(/attendibilita (alta|media)/);
  });

  it('Fonti discordanti: i due nomi in sospeso, con l\'etichetta', () => {
    expect(testo(prima)).toContain('Ivo Contrasto o Leo Disaccordo Fonti discordanti');
  });

  it('Vacante con la nota della fonte, e nome della squadra giovanile della competizione', () => {
    expect(testo(giovanile)).toContain('Allenatore Juniores Nazionale U19 Vacante Esonero, sostituto non ancora annunciato');
    expect(giovanile).toMatch(/<button[^>]*class="riga tocco vacante"/);
  });

  it('una tab senza nessun dato lo dice con una riga non toccabile; con dei ruoli la riga non c\'è', () => {
    const vuota = corpo('settore-giovanile', SFOGLIA, {
      ...schedaProva, organigramma: [{ area: 'prima-squadra', posti: primaSquadra }, { area: 'settore-giovanile', posti: [] }],
    } as SchedaClub);
    expect(vuota).toContain('<p class="riga nessun-dato">Nessun dato per questa sezione</p>');
    expect(prima + giovanile).not.toContain('Nessun dato');
  });

  it('tutti i ruoli passati alla scheda hanno la loro riga', () => {
    for (const p of primaSquadra) expect(prima).toContain(p.etichetta);
    for (const p of settoreGiovanile) expect(giovanile).toContain(p.etichetta);
  });

  it('le tab mostrano un\'area alla volta e segnano quella scelta', () => {
    expect(prima).toMatch(/aria-selected="true"[^>]*>Prima squadra/);
    expect(prima).not.toContain('Responsabile settore giovanile');
    expect(giovanile).toMatch(/aria-selected="true"[^>]*>Settore giovanile/);
    expect(giovanile).not.toContain('Presidente / CEO');
  });

  it('intestazione: competizione e girone, posizione e punti, aggiornamento', () => {
    expect(testo(prima)).toContain('Società Sportiva Dilettantistica Esempio Serie D Girone A 3° posto · 26 punti Aggiornato 3 giorni fa');
  });

  it('il tocco su un nome apre il profilo; Vacante e Fonti discordanti il pannello Fonte', () => {
    const aperte: RiferimentoFonte[][] = [];
    const profili: string[] = [];
    const righe = (posti: PostoOrganigramma[], area: Area) => elementi(
      RuoliArea({ area, posti, onFonte: (r) => aperte.push(r), onProfilo: (id) => profili.push(id), onElenco: nulla }),
      (p) => typeof p.onApri === 'function',
    );
    righe(primaSquadra, 'prima-squadra').forEach((r) => (r.props.onApri as () => void)());
    righe(settoreGiovanile, 'settore-giovanile').forEach((r) => (r.props.onApri as () => void)());
    const primi = (posti: PostoOrganigramma[]) => posti.flatMap((p) =>
      p.stato.tipo === 'nome' && !p.stato.discordanti ? [p.stato.voci[0].persona.id] : []);
    expect(profili).toEqual([...primi(primaSquadra), ...primi(settoreGiovanile)]);
    const allenatore = primaSquadra[3].stato as Extract<StatoRuolo, { tipo: 'nome' }>;
    // Fonti discordanti (nessun profilo: i nomi sono in sospeso) e Vacante: le sole due righe con la fonte.
    expect(aperte).toEqual([
      allenatore.voci.map((v) => ({ tipo: 'incarico', id: v.incarico.id })),
      [{ tipo: 'vacante', id: 'vac-prova' }],
    ]);
  });

  it('nell\'elenco del "+N" ogni nome apre il suo profilo', () => {
    const aperte: RiferimentoFonte[][] = [];
    const profili: string[] = [];
    const righe = elementi(
      ElencoPersone({ posto: primaSquadra[2], onFonte: (r) => aperte.push(r), onProfilo: (id) => profili.push(id) }),
      (p) => typeof p.onApri === 'function',
    );
    righe.forEach((r) => (r.props.onApri as () => void)());
    const stato = primaSquadra[2].stato as Extract<StatoRuolo, { tipo: 'nome' }>;
    expect(profili).toEqual(stato.voci.map((v) => v.persona.id));
    expect(aperte).toEqual([]);
    expect(html(<ElencoPersone posto={primaSquadra[2]} onFonte={nulla} onProfilo={nulla} />))
      .toContain('aria-label="Scouting: Carlo Primo. Apri il profilo"');
  });

  it('il testo accessibile dice cosa si apre', () => {
    expect(corpo('prima-squadra')).toContain('aria-label="Direttore sportivo: Bruno Fittizio. Apri il profilo"');
    expect(corpo('prima-squadra')).toContain('Ivo Contrasto e Leo Disaccordo. Apri la fonte');
    expect(corpo('settore-giovanile')).toContain('aria-label="Allenatore Juniores Nazionale U19: vacante. Apri la fonte"');
  });
});

describe('incarichi conclusi: "In carica dal" e "Prima: …" (F3b)', () => {
  const ds = ruolo('direttore-sportivo', 'Direttore sportivo', 'prima-squadra');
  const exVoce = (nome: string, cognome: string, fine = '2026-09-10'): VoceIncarico => {
    const v = voce(nome, cognome);
    return { ...v, incarico: { ...v.incarico, alla: '2026-27', fine } as Incarico };
  };
  const subentrato = (nome: string, cognome: string, inCaricoDal: string): VoceIncarico => {
    const v = voce(nome, cognome);
    return { ...v, incarico: { ...v.incarico, inizio: inCaricoDal } as Incarico, inCaricoDal };
  };
  const htmlPosti = (posti: PostoOrganigramma[], aperte: RiferimentoFonte[][] = []) =>
    html(RuoliArea({ area: 'prima-squadra', posti, onFonte: (r) => aperte.push(r), onProfilo: nulla, onElenco: nulla }) as ReactElement);

  it('ex con sostituto: "In carica dal" sotto il titolare e "Prima: …" sotto di lui', () => {
    const ex = exVoce('Ugo', 'Uscente');
    const h = htmlPosti([{ ...posto(ds, conNome([subentrato('Nino', 'Nuovo', '2026-10-14')])), precedente: ex }]);
    expect(testo(h)).toBe('Direttore sportivo Nino Nuovo In carica dal 14/10/2026 Prima: Ugo Uscente, fino al 10/09/2026');
    expect(h.indexOf('Nino Nuovo')).toBeLessThan(h.indexOf('Prima:'));
    expect(h).toMatch(/<button[^>]*class="riga tocco precedente"/);
  });

  it('ex senza sostituto: "Prima: …" sotto Vacante', () => {
    const h = htmlPosti([{ ...posto(ds, { tipo: 'vacante', vacante: { ...VACANTE, ruoloId: 'direttore-sportivo' } }), precedente: exVoce('Ugo', 'Uscente') }]);
    expect(testo(h)).toBe('Direttore sportivo Vacante Esonero, sostituto non ancora annunciato Prima: Ugo Uscente, fino al 10/09/2026');
  });

  it('nessun ex: nessuna riga in più e nessuna data "In carica dal"', () => {
    const h = corpo('prima-squadra') + corpo('settore-giovanile');
    expect(h).not.toContain('riga precedente');
    expect(h).not.toContain('riga tocco precedente');
    expect(h).not.toContain('Prima:');
    expect(h).not.toContain('In carica dal');
    expect(htmlPosti([posto(ds, conNome([voce('Nino', 'Nuovo')]))])).not.toContain('Prima:');
  });

  it('il tocco su "Prima: …" apre la fonte dell\'incarico concluso; il titolare apre il suo profilo', () => {
    const ex = exVoce('Ugo', 'Uscente');
    const nuovo = subentrato('Nino', 'Nuovo', '2026-10-14');
    const aperte: RiferimentoFonte[][] = [];
    const profili: string[] = [];
    const albero = RuoliArea({ area: 'prima-squadra', posti: [{ ...posto(ds, conNome([nuovo])), precedente: ex }], onFonte: (r) => aperte.push(r), onProfilo: (id) => profili.push(id), onElenco: nulla });
    const righe = elementi(albero, (p) => typeof p.onApri === 'function');
    expect(righe).toHaveLength(2);
    (righe[1].props.onApri as () => void)();
    expect(aperte).toEqual([[{ tipo: 'incarico', id: ex.incarico.id }]]);
    (righe[0].props.onApri as () => void)();
    expect(profili).toEqual([nuovo.persona.id]);
    expect(aperte).toHaveLength(1);
  });

  it('nomi lunghi: il testo c\'è per intero, in testo secondario e non nella riga del ruolo (che ha i puntini)', () => {
    const lungo = exVoce('Maria Giovanna Bartolomea', 'Ferrari-Castelnuovo di San Giovanni Valdarno');
    const h = htmlPosti([{ ...posto(ds, conNome([voce('Nino', 'Nuovo')])), precedente: lungo }]);
    expect(testo(h)).toContain('Prima: Maria Giovanna Bartolomea Ferrari-Castelnuovo di San Giovanni Valdarno, fino al 10/09/2026');
    expect(h).toMatch(/<span class="dettaglio">Prima: /);
    expect(h).not.toMatch(/<span class="ruolo">[^<]*Prima/);
  });

  it('Scouting: la riga "Prima: …" sta dopo la riga con l\'indicatore', () => {
    const sc = ruolo('scouting-prima-squadra', 'Scouting', 'prima-squadra', true);
    const h = htmlPosti([{ ...posto(sc, conNome([voce('A', 'Uno'), voce('B', 'Due'), voce('C', 'Tre')])), precedente: exVoce('Ugo', 'Uscente') }]);
    expect(h.indexOf('indicatore-persone')).toBeGreaterThan(-1);
    expect(h.indexOf('indicatore-persone')).toBeLessThan(h.indexOf('Prima:'));
  });
});

describe('persone in più: una riga e l\'indicatore', () => {
  it('Scouting con 5 persone: la prima in vista e "+4"', () => {
    const prima = corpo('prima-squadra');
    expect(testo(prima)).toContain('Scouting Carlo Primo +4');
    expect(testo(prima)).not.toContain('Dario Secondo');
    expect(prima).toContain('aria-label="Scouting: altre 4 persone. Apri l&#x27;elenco completo"');
  });

  it('il conteggio: oltre alla riga; ruoli con una persona e Vacante non hanno indicatore', () => {
    const scouting = ruolo('s', 'Scouting', 'prima-squadra', true);
    expect(rigaInVista(posto(scouting, conNome([voce('A', 'A'), voce('B', 'B'), voce('C', 'C')])))).toMatchObject({ altri: 2 });
    expect(rigaInVista(posto(scouting, conNome([voce('A', 'A')])))).toMatchObject({ altri: 0 });
    expect(rigaInVista(posto(scouting, { tipo: 'vacante', vacante: VACANTE }))).toMatchObject({ altri: 0 });
    expect(rigaInVista(primaSquadra[3])).toMatchObject({ altri: 0 });
    expect(corpo('settore-giovanile', SFOGLIA, {
      ...schedaProva, organigramma: [{ area: 'settore-giovanile', posti: [settoreGiovanile[0], settoreGiovanile[2]] }],
    })).not.toContain('indicatore-persone');
  });

  it('l\'indicatore apre il pannello con l\'elenco completo di quel ruolo', () => {
    const elenchi: PostoOrganigramma[] = [];
    const [riga] = elementi(RuoliArea({ area: 'prima-squadra', posti: primaSquadra, onFonte: nulla, onProfilo: nulla, onElenco: (p) => elenchi.push(p) }),
      (p) => !!p.altri);
    (riga.props.altri as { onApri: () => void }).onApri();
    expect(elenchi).toEqual([primaSquadra[2]]);

    const p = pannelloElenco('club-prova', 'scouting-prima-squadra');
    expect(postoDelPannello(schedaProva, p)).toEqual({ area: 'prima-squadra', posto: primaSquadra[2] });
    // Pannello di un altro club o di un altro tipo: niente elenco.
    expect(postoDelPannello(schedaProva, pannelloElenco('altro-club', 'scouting-prima-squadra'))).toBeUndefined();
    expect(postoDelPannello(schedaProva, { tipo: 'fonte', rif: [] })).toBeUndefined();
  });

  it('l\'elenco completo mostra tutte le persone, ognuna toccabile', () => {
    const h = html(<ElencoPersone posto={primaSquadra[2]} onFonte={nulla} onProfilo={nulla} />);
    for (const c of ['Primo', 'Secondo', 'Terzo', 'Quarto', 'Quinto']) expect(h).toContain(c);
    expect(h.match(/class="riga tocco nome"/g)).toHaveLength(5);
  });
});

describe('sfogliare i club nell\'ordine di classifica', () => {
  it('indicatore "3 di 18 · Serie D Girone A" tra le frecce', () => {
    expect(testoIndicatore(SFOGLIA)).toBe('3 di 18 · Serie D Girone A');
    const h = html(<BarraSfoglia s={SFOGLIA} onPrecedente={nulla} onSuccessivo={nulla} />);
    expect(testo(h)).toBe('3 di 18 · Serie D Girone A');
    expect(h).not.toContain('disabled');
  });

  it('precedente e successivo dalla sequenza; ai bordi la freccia è spenta', () => {
    const seq = Array.from({ length: 18 }, (_, i) => `c${i + 1}`);
    const primo = { ...posizioneIn(seq, 'c1'), etichetta: 'Serie D Girone A' };
    const ultimo = { ...posizioneIn(seq, 'c18'), etichetta: 'Serie D Girone A' };
    expect(primo).toMatchObject({ precedente: undefined, successivo: 'c2' });
    expect(html(<BarraSfoglia s={primo} onPrecedente={nulla} onSuccessivo={nulla} />))
      .toMatch(/aria-label="Club precedente" disabled=""/);
    expect(html(<BarraSfoglia s={ultimo} onPrecedente={nulla} onSuccessivo={nulla} />))
      .toMatch(/aria-label="Club successivo" disabled=""/);
    expect(testoIndicatore(ultimo)).toBe('18 di 18 · Serie D Girone A');
  });

  it('le frecce chiamano precedente e successivo', () => {
    const prec = vi.fn(), succ = vi.fn();
    const tasti = elementi(BarraSfoglia({ s: SFOGLIA, onPrecedente: prec, onSuccessivo: succ }), (p) => typeof p.onClick === 'function');
    tasti.forEach((t) => (t.props.onClick as () => void)());
    expect(prec).toHaveBeenCalledOnce();
    expect(succ).toHaveBeenCalledOnce();
  });

  it('un club da solo nella lista: nessuna freccia', () => {
    expect(html(<BarraSfoglia s={{ indice: 0, totale: 1, etichetta: 'Serie A' }} onPrecedente={nulla} onSuccessivo={nulla} />)).toBe('');
  });
});

describe('indietro un passo alla volta', () => {
  it('con un pannello aperto lo chiude, altrimenti torna alla schermata precedente', () => {
    expect(passoIndietro({ tipo: 'fonte', rif: [] })).toBe('chiudi-pannello');
    expect(passoIndietro({ tipo: 'elenco', chiave: 'x' })).toBe('chiudi-pannello');
    expect(passoIndietro(undefined)).toBe('schermata-precedente');
  });

  it('nella cronologia: Fonte sopra l\'elenco → elenco → scheda → Esplora (tab e club sfogliati non aggiungono passi)', async () => {
    const router = createMemoryRouter([{ path: '/', element: null }, { path: '/club/:id', element: null }], { initialEntries: ['/'] });
    const pannello = () => (router.state.location.state as StatoNav | null)?.pannello;
    const stato = () => (router.state.location.state as StatoNav | null) ?? {};
    const sequenza = ['a', 'b', 'c'];

    // Da Esplora alla scheda (useApriClub), poi cambio tab e club (sostituiscono la pagina, come useSequenzaClub.vaiA).
    await router.navigate('/club/a', { state: { sequenza, etichetta: 'Serie D Girone A' } satisfies StatoNav });
    await router.navigate('/club/a', { replace: true, state: { ...stato(), tab: 'settore-giovanile' } });
    await router.navigate('/club/b', { replace: true, state: { ...stato(), pannello: undefined } });
    // Pannelli come usePannello().apri: ognuno è un passo nella cronologia.
    const elenco: Pannello = pannelloElenco('b', 'scouting-settore-giovanile');
    await router.navigate('/club/b', { state: { ...stato(), pannello: elenco } });
    await router.navigate('/club/b', { state: { ...stato(), pannello: { tipo: 'fonte', rif: [{ tipo: 'incarico', id: 'i1' }] } } });

    expect(pannello()?.tipo).toBe('fonte');
    expect(passoIndietro(pannello())).toBe('chiudi-pannello');
    await router.navigate(-1);
    expect(pannello()).toEqual(elenco);
    await router.navigate(-1);
    expect(pannello()).toBeUndefined();
    expect(router.state.location.pathname).toBe('/club/b');
    expect(stato().tab).toBe('settore-giovanile');
    expect(passoIndietro(pannello())).toBe('schermata-precedente');
    await router.navigate(-1);
    expect(router.state.location.pathname).toBe('/');
    router.dispose();
  });
});

describe('testi della scheda', () => {
  it('aggiornamento, classifica, tab di partenza', () => {
    expect(testoAggiornato('2026-12-05T10:30:00Z', ORA)).toBe('Aggiornato 3 giorni fa');
    expect(testoAggiornato('2026-12-08T08:00:00Z', ORA)).toBe('Aggiornato oggi');
    expect(testoAggiornato('2026-12-07T10:00:00Z', ORA)).toBe('Aggiornato ieri');
    expect(testoAggiornato('2026-08-01T10:00:00Z', ORA)).toMatch(/^Aggiornato il 1 ago/);
    expect(testoClassifica({ posizione: 1, punti: 1 })).toBe('1° posto · 1 punto');
    expect(tabAttiva(undefined, schedaProva)).toBe('prima-squadra');
    expect(tabAttiva('settore-giovanile', schedaProva)).toBe('settore-giovanile');
  });
});

describe('con i dati della demo (Atalanta, Biellese, Lugano)', () => {
  const servizio = new DemoDataService(caricaDatiDemo(ORA));
  /** I club con una scheda: quelli con una Partecipazione nella stagione (altri possono stare solo nello Storico). */
  const clubConScheda = () => {
    const d = caricaDatiDemo(ORA);
    return d.partecipazioni.filter((p) => p.stagione === d.stagione).map((p) => p.clubId);
  };

  it('nei 50 club: almeno 3 club con "Prima: …", almeno uno con ex titolare e Vacante, "In carica dal" dove c\'è un sostituto', async () => {
    const club = clubConScheda();
    const conPrima: string[] = [];
    let exEVacante = 0, exConSostituto = 0;
    for (const id of club) {
      const scheda = (await servizio.schedaClub(id))!;
      let trovato = false;
      for (const { area, posti } of scheda.organigramma) {
        const h = corpo(area, { indice: 0, totale: 1, etichetta: '' }, scheda);
        for (const p of posti.filter((x) => x.precedente)) {
          trovato = true;
          expect(testo(h)).toContain(`Prima: ${p.precedente!.persona.nome} ${p.precedente!.persona.cognome}, fino al `);
          if (p.stato.tipo === 'vacante') exEVacante++;
          if (p.stato.tipo === 'nome') {
            exConSostituto++;
            expect(p.stato.voci[0].inCaricoDal).toBeDefined();
            expect(testo(h)).toContain('In carica dal ');
          }
        }
      }
      if (trovato) conPrima.push(id);
    }
    expect(conPrima.length).toBeGreaterThanOrEqual(3);
    expect(exEVacante).toBeGreaterThanOrEqual(1);
    expect(exConSostituto).toBeGreaterThanOrEqual(1);
  });

  it.each([['napoli', 'Patron'], ['bologna', 'Co-presidente']])(
    '%s: in riga il Presidente con "+1", che apre "%s"', async (id, etichetta) => {
      const scheda = (await servizio.schedaClub(id))!;
      const presidente = scheda.organigramma[0].posti.find((p) => p.ruolo.id === 'presidente')!;
      expect(rigaInVista(presidente).altri).toBe(1);
      const h = corpo('prima-squadra', SFOGLIA, scheda);
      expect(h).toContain('aria-label="Presidente: un&#x27;altra persona.');
      expect(testo(h)).not.toContain(etichetta);
      const elenco = testo(html(<ElencoPersone posto={presidente} onFonte={nulla} onProfilo={nulla} />));
      expect(elenco).toContain(`${etichetta} ${presidente.inPiu![0].stato.tipo === 'nome' ? presidente.inPiu![0].stato.voci[0].persona.nome : ''}`);
      expect(elenco).not.toContain('·');
    });

  it.each(['atalanta', 'biellese', 'lugano'])('%s: ogni ruolo di entrambe le tab compare nel suo stato', async (id) => {
    const scheda = (await servizio.schedaClub(id))!;
    expect(scheda).toBeDefined();
    const s: Sfoglia = { indice: 0, totale: 1, etichetta: scheda.etichetta };
    for (const { area, posti } of scheda.organigramma) {
      const h = corpo(area, s, scheda);
      expect(h).toContain(scheda.club.nome);
      for (const p of posti) {
        expect(h).toContain(p.etichetta);
        const { riga, altri } = rigaInVista(p);
        if (altri > 0) expect(testo(h)).toContain(`+${altri}`);
        for (const r of [riga]) {
          if (r.tipo === 'vacante') expect(h).toContain('Vacante');
          if (r.tipo === 'discordanti') expect(h).toContain('Fonti discordanti');
          if (r.tipo === 'nome') expect(h).toContain(`${r.voce.persona.nome} ${r.voce.persona.cognome}`);
        }
      }
    }
  });

  it('nei 50 club della demo: mai "Non trovato" né l\'etichetta Alta o Media, né nella scheda né negli elenchi', async () => {
    const pagine: string[] = [];
    for (const id of clubConScheda()) {
      const scheda = (await servizio.schedaClub(id))!;
      for (const { area, posti } of scheda.organigramma) {
        pagine.push(corpo(area, { indice: 0, totale: 1, etichetta: '' }, scheda));
        for (const posto of posti) pagine.push(html(<ElencoPersone posto={posto} onFonte={nulla} onProfilo={nulla} />));
      }
    }
    const tutto = pagine.join('');
    expect(tutto).not.toMatch(/attendibilita (alta|media)/);
    expect(tutto).not.toMatch(/non[ -]trovato/i);
    for (const t of ['attendibilita fonti-discordanti', 'stato-vacante', 'indicatore-persone']) {
      expect(tutto).toContain(t);
    }
  });
});
