import { describe, expect, it } from 'vitest';
import { TIPI_ZONA } from '../domain/etichette';
import { dataRiferimento } from '../domain/novita';
import { costruisciOrganigramma, postiDellaRiga } from '../domain/organigramma';
import { inStagione } from '../domain/stagioni';
import { caricaDatiDemo } from './caricaDemo';
import { verificaCoerenza } from './coerenza';
import type { DatiDemo } from './formatoFile';

/** «Oggi» dei test è la data dei dati: così restano veri quando classifica e generatore si rilanciano. */
const RIF = dataRiferimento(caricaDatiDemo().classifiche);
const ORA = new Date(`${RIF}T12:00:00Z`);
const dati = () => caricaDatiDemo(ORA);

describe('coerenza dei dati della demo', () => {
  const d = dati();
  const clubDellaStagione = d.partecipazioni.filter((p) => p.stagione === d.stagione).map((p) => p.clubId);

  it('nessun problema segnalato dalla verifica completa', () => {
    expect(verificaCoerenza(d)).toEqual([]);
  });

  it('ci sono i 3 club d\'esempio e ogni competizione ha almeno un club', () => {
    expect(clubDellaStagione).toEqual(expect.arrayContaining(['atalanta', 'biellese', 'lugano']));
    for (const c of d.competizioni) expect(d.partecipazioni.some((p) => p.competizioneId === c.id)).toBe(true);
  });

  it('compaiono solo ruoli con un nome o Vacanti', () => {
    for (const p of d.partecipazioni) {
      const competizione = d.competizioni.find((c) => c.id === p.competizioneId)!;
      const aree = costruisciOrganigramma({
        ruoli: d.ruoli, competizione, stagione: d.stagione,
        incarichi: d.incarichi.filter((i) => i.clubId === p.clubId),
        vacanti: d.vacanti.filter((v) => v.clubId === p.clubId),
        persona: (id) => d.persone.find((x) => x.id === id),
      });
      for (const { stato } of aree.flatMap((a) => a.posti).flatMap(postiDellaRiga)) {
        expect(['nome', 'vacante']).toContain(stato.tipo);
        if (stato.tipo === 'nome') expect(stato.voci.length).toBeGreaterThan(0);
      }
    }
  });

  it('nessuna persona ha due incarichi attuali', () => {
    const attuali = d.incarichi.filter((i) => !i.fine && inStagione(d.stagione, i.dalla, i.alla)).map((i) => i.personaId);
    expect(new Set(attuali).size).toBe(attuali.length);
  });

  it('ogni incarico ha una fonte esistente e un\'attendibilità', () => {
    const fonti = new Set(d.fonti.map((f) => f.id));
    for (const i of d.incarichi) {
      expect(fonti.has(i.fonteId)).toBe(true);
      expect(['alta', 'media', 'fonti-discordanti']).toContain(i.attendibilita);
      expect(i.verificatoIl).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
    for (const v of d.vacanti) expect(fonti.has(v.fonteId)).toBe(true);
  });

  it('le zone sono solo dei 4 tipi ammessi', () => {
    const zone = d.competizioni.flatMap((c) => [...c.zone, ...c.gironi.flatMap((g) => g.zone ?? [])]);
    expect(zone.length).toBeGreaterThan(0);
    for (const z of zone) expect(TIPI_ZONA).toContain(z.tipo);
  });

  it('nei dati d\'esempio compaiono Vacanti, Fonti discordanti e nomi Media', () => {
    expect(d.vacanti.length).toBeGreaterThan(0);
    expect(d.incarichi.some((i) => i.attendibilita === 'fonti-discordanti')).toBe(true);
    expect(d.incarichi.some((i) => i.attendibilita === 'media')).toBe(true);
  });
});

describe('la verifica di coerenza trova gli errori', () => {
  const conModifica = (f: (d: DatiDemo) => void) => { const d = structuredClone(dati()); f(d); return verificaCoerenza(d); };

  it('classifica: stessa posizione solo a pari punti, e nessun buco', () => {
    const conRighe = (righe: [posizione: number, punti: number][]) => conModifica((x) => {
      const k = x.classifiche.find((c) => c.competizioneId === 'serie-a')!;
      k.righe = righe.map(([posizione, punti], i) => ({ ...k.righe[i], posizione, punti }));
    });
    expect(conRighe([[1, 30], [2, 25], [2, 25], [4, 20]])).toEqual([]);
    expect(conRighe([[1, 30], [2, 25], [2, 24], [4, 20]])).toContain('classifica serie-a: posizione ripetuta a punti diversi');
    expect(conRighe([[1, 30], [3, 25], [4, 24]])).toContain('classifica serie-a: le posizioni non vanno da 1 a 3');
  });

  it('persona con due incarichi attuali', () => {
    const errori = conModifica((d) => { d.incarichi.push({ ...d.incarichi[0], id: 'doppio', ruoloId: 'presidente', clubId: 'lugano' }); });
    expect(errori.some((e) => e.includes('incarichi attuali'))).toBe(true);
  });

  it('incarico senza fonte o senza attendibilità', () => {
    expect(conModifica((d) => { d.incarichi[0].fonteId = ''; }).some((e) => e.includes('senza fonte'))).toBe(true);
    expect(conModifica((d) => { (d.incarichi[0] as { attendibilita: string }).attendibilita = 'non-verificato'; })
      .some((e) => e.includes('attendibilità'))).toBe(true);
  });

  it('zona di un tipo non ammesso', () => {
    const errori = conModifica((d) => { (d.competizioni[0].zone as { tipo: string; da: number; a: number }[]).push({ tipo: 'europa', da: 1, a: 4 }); });
    expect(errori.some((e) => e.includes('non ammesso'))).toBe(true);
  });

  it('ruolo vacante che ha anche un nome', () => {
    const errori = conModifica((d) => {
      const i = d.incarichi[0];
      d.vacanti.push({ id: 'v-x', clubId: i.clubId, ruoloId: i.ruoloId, stagione: d.stagione, fonteId: i.fonteId, verificatoIl: i.verificatoIl });
    });
    expect(errori.some((e) => e.includes('ha anche un nome'))).toBe(true);
  });

  it('ruolo vacante senza "dal", o con una data futura', () => {
    expect(conModifica((d) => { delete d.vacanti[0].dal; }).some((e) => e.includes('senza la data "dal"'))).toBe(true);
    expect(conModifica((d) => { d.vacanti[0].dal = '2027-06-01'; }).some((e) => e.includes('dopo la data di riferimento'))).toBe(true);
    expect(conModifica((d) => { d.vacanti[0].dal = '2025-01-01'; }).some((e) => e.includes('non valida per la stagione'))).toBe(true);
  });

  it('Storico prima del 2016-17 e carriere prima del 1995-96 o al contrario', () => {
    expect(conModifica((d) => { d.incarichi[0].dalla = '2015-16'; }).some((e) => e.includes('fuori dallo Storico'))).toBe(true);
    expect(conModifica((d) => { d.carriere[0].dalla = '1994-95'; }).some((e) => e.includes('stagioni non valide'))).toBe(true);
    expect(conModifica((d) => { d.carriere[0].dalla = '2010-11'; d.carriere[0].alla = '2009-10'; }).some((e) => e.includes('stagioni non valide'))).toBe(true);
  });

  describe('patron, co-presidenti e squadra seguita (F3c, F3e)', () => {
    const titolareDi = (d: DatiDemo, ruoloId: string) => d.incarichi.find((i) => i.ruoloId === ruoloId && !i.fine && !i.qualifica)!;

    it('i dati della demo hanno Patron e Co-presidenti, ruoli propri senza qualifica', () => {
      const d = dati();
      const extra = d.incarichi.filter((i) => i.ruoloId === 'patron' || i.ruoloId === 'co-presidente');
      expect(extra.length).toBeGreaterThanOrEqual(3);
      expect(extra.every((i) => i.qualifica === undefined)).toBe(true);
    });

    it('qualifica in un ruolo che non la prevede, o vuota', () => {
      for (const ruoloId of ['presidente', 'patron', 'co-presidente', 'allenatore']) {
        expect(conModifica((d) => { titolareDi(d, ruoloId).qualifica = 'U17'; }).some((e) => e.includes('non prevede una qualifica')), ruoloId).toBe(true);
      }
      expect(conModifica((d) => { titolareDi(d, 'capo-scouting').qualifica = ' '; }).some((e) => e.includes('qualifica vuota'))).toBe(true);
    });

    it('un secondo Presidente è un errore; come Patron è valido', () => {
      const secondo = (ruoloId: string) => (d: DatiDemo) => {
        const t = titolareDi(d, 'presidente');
        d.persone.push({ id: 'p-extra', nome: 'Prova', cognome: 'Finto' });
        // Un club senza Patron: il secondo "patron" nello stesso club sarebbe a sua volta un doppione.
        d.incarichi.push({ ...t, id: 'inc-extra', personaId: 'p-extra', ruoloId });
      };
      expect(conModifica(secondo('presidente')).some((e) => e.includes('più persone in un ruolo singolo'))).toBe(true);
      expect(conModifica(secondo('patron'))).toEqual([]);
    });

    it('un ruolo può stare solo nella riga di un ruolo principale della stessa area, che viene prima', () => {
      const conRiga = (inRigaDi: string) => conModifica((d) => { d.ruoli.find((r) => r.id === 'patron')!.inRigaDi = inRigaDi; });
      for (const sbagliato of ['nessuno', 'co-presidente', 'responsabile-settore-giovanile', 'allenatore']) {
        expect(conRiga(sbagliato).some((e) => e.includes('non può stare nella riga')), sbagliato).toBe(true);
      }
    });
  });

  describe('incarichi conclusi (date inizio e fine)', () => {
    type I = DatiDemo['incarichi'][number];
    const stessoRuolo = (a: I, b: I) => a.clubId === b.clubId && a.ruoloId === b.ruoloId;
    const subentrato = (d: DatiDemo, e: I) => d.incarichi.find((i) => !i.fine && i.inizio && stessoRuolo(i, e));
    /** Un ex titolare che ha un sostituto con la data di inizio, e il sostituto. */
    const coppia = (d: DatiDemo) => {
      const e = d.incarichi.find((i) => i.fine && subentrato(d, i))!;
      return { ex: e, nuovo: subentrato(d, e)! };
    };
    const ex = (d: DatiDemo) => coppia(d).ex;
    const sostituto = (d: DatiDemo) => coppia(d).nuovo;

    it('i dati della demo hanno ex titolari e sostituti da controllare', () => {
      const d = dati();
      expect(d.incarichi.filter((i) => i.fine).length).toBeGreaterThanOrEqual(3);
      expect(sostituto(d)).toBeDefined();
      expect(d.incarichi.filter((i) => i.fine && !subentrato(d, i)).length).toBeGreaterThanOrEqual(1); // senza sostituto: Vacante
    });

    it('fine prima di inizio', () => {
      const errori = conModifica((d) => { const i = ex(d); i.inizio = '2026-12-01'; i.fine = '2026-11-01'; });
      expect(errori.some((e) => e.includes('fine prima di inizio'))).toBe(true);
    });

    it('chi ha lasciato finisce dopo l\'inizio di chi è subentrato nello stesso ruolo', () => {
      const errori = conModifica((d) => { const { ex: e, nuovo } = coppia(d); e.fine = '2026-10-30'; nuovo.inizio = '2026-10-20'; });
      expect(errori.some((e) => e.includes('dopo l\'inizio'))).toBe(true);
    });

    it('date non valide o fuori dalla stagione dell\'incarico', () => {
      expect(conModifica((d) => { ex(d).fine = '14/10/2026'; }).some((e) => e.includes('non è una data valida'))).toBe(true);
      expect(conModifica((d) => { ex(d).fine = '2026-02-10'; }).some((e) => e.includes('fuori dall\'ultima stagione'))).toBe(true);
      expect(conModifica((d) => { sostituto(d).inizio = '2025-09-01'; }).some((e) => e.includes('fuori dalla prima stagione'))).toBe(true);
    });

    it('date future o dopo la verifica', () => {
      const domani = new Date(Date.parse(RIF) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      expect(conModifica((d) => { ex(d).fine = domani; }).some((e) => e.includes('dopo la data di riferimento'))).toBe(true);
      expect(conModifica((d) => { ex(d).verificatoIl = '2026-01-01T10:30:00.000Z'; }).some((e) => e.includes('verificato'))).toBe(true);
    });

    it('un ex titolare non occupa il ruolo: il Vacante accanto a lui è valido, ma non con un titolare in carica', () => {
      const d = dati();
      const v = d.vacanti.find((x) => d.incarichi.some((i) => i.fine && i.clubId === x.clubId && i.ruoloId === x.ruoloId))!;
      expect(v).toBeDefined();
      expect(verificaCoerenza(d)).toEqual([]);
      expect(conModifica((x) => {
        const e = x.incarichi.find((i) => i.fine && i.clubId === v.clubId && i.ruoloId === v.ruoloId)!;
        x.incarichi.push({ ...e, id: 'in-carica', fine: undefined, personaId: x.persone[0].id });
      }).some((e) => e.includes('ha anche un nome'))).toBe(true);
    });
  });
});
