// L'anteprima su un piccolo file che usa club e persone della semina (gli stessi delle proposte finte di
// supabase/seed-demo/proposte.sql): una riga per ogni caso dell'istruzione 28.
import { describe, expect, it } from 'vitest';
import { applicaProposta, type Catalogo } from '../coda/applica';
import { leggiContenuto, leggiFonte } from '../coda/contenuto';
import type { Proposta, PropostaNuova } from '../coda/tipi';
import { caricaDatiDemo } from '../data/caricaDemo';
import { righeDaiJson } from '../data/supabase/righeDiProva';
import { preparaAnteprima, type Anteprima } from './anteprima';
import { COLONNE, leggiFile } from './lettura';
import esempio from './prove/esempio-import.csv?raw';
import { csv, csvDaRighe, fileDiProva, riga, type RigaDiProva } from './provaFile';

const tabelle = righeDaiJson();

async function anteprima(righe: RigaDiProva[], coda: Proposta[] = []) {
  return preparaAnteprima(await leggiFile(fileDiProva('prova.csv', csvDaRighe(righe))), tabelle, coda);
}

const inAttesa = (p: PropostaNuova, id = 'q'): Proposta =>
  ({ ...p, id, tipo: p.contenuto.tipo, stato: 'in-attesa', problemi: [], creataDa: 'u', creataIl: '2026-12-23T00:00:00Z' });

/** La riga 2 è la prima: «riga(n)» del foglio. */
const RIGHE: RigaDiProva[] = [
  /* 2 */ riga({ nazionalita: 'IT', linkedin: 'https://www.linkedin.com/in/esempio-bressanelli' }),
  /* 3 */ riga({ ruolo: 'Presidente', nome: 'Roberto', cognome: 'Sormani' }),
  /* 4 */ riga({ club: 'Monza', ruolo: 'Presidente', nome: 'Stefano', cognome: 'Inventato' }),
  /* 5 */ riga({
    club: 'Monza', ruolo: 'Allenatore prima squadra', stato: 'Vacante', nome: '', cognome: '', attendibilita: '',
    fonte_url: 'https://www.giornale-esempio.it/monza', tipo_fonte: 'Articolo', dal: '12/12/2026', note: 'Esonero',
  }),
  /* 6 */ riga({ ruolo: 'DS', nome: 'Nicola', cognome: 'Redaelli', al: '2026-12-10', tipo_fonte: 'Comunicato' }),
  /* 7 */ riga({ ruolo: 'Patron', stato: 'Non trovato', nome: '', cognome: '', attendibilita: '', fonte_url: '', tipo_fonte: '' }),
  /* 8 */ riga({ club: 'Brescia', nome: 'Matteo', cognome: 'Cassinari', attendibilita: 'Da verificare' }),
  /* 9 */ riga({
    club: 'monza', ruolo: 'CEO', nome: 'Paola', cognome: 'Ghezzi', tipo_fonte: 'Conferma interna', fonte_url: '',
  }),
  /* 10 */ riga({ nome: 'Ada', cognome: 'Senzavoto', ruolo: 'Direttore operativo', attendibilita: '' }),
  /* 11 */ riga({ ruolo: 'Responsabile area tecnica', nome: 'Bruno', cognome: 'Ignoto' }),
  /* 12 */ riga({ club: 'Atalanta BC', nome: 'Carlo', cognome: 'Ignoto' }),
  /* 13 */ riga({ ruolo: 'Direttore operativo', nome: 'Dario', cognome: 'Ignoto', fonte_url: '' }),
  /* 14 */ riga({ ruolo: 'Patron', nome: 'Paolo', cognome: 'Bonfanti' }),
  /* 15 */ riga({ club: 'Monza', nome: 'Nicola', cognome: 'Redaelli', dal: '2026-07-01' }),
];

const righe = (voci: { riga: number }[]) => voci.map((v) => v.riga);
const voce = (a: Anteprima, n: number) =>
  [...a.entrano, ...a.presenti, ...a.inCoda, ...a.dubbi, ...a.scartate, ...a.ignorate].find((v) => v.riga === n)!;
const proposta = (a: Anteprima, n: number) => a.entrano.find((v) => v.riga === n)!.proposta;

describe('ogni caso', () => {
  it('ogni riga finisce in una categoria sola', async () => {
    const a = await anteprima(RIGHE);
    expect(a.stagione).toBe('2026-27');
    expect({
      entrano: righe(a.entrano), presenti: righe(a.presenti), dubbi: righe(a.dubbi), scartate: righe(a.scartate),
      ignorate: righe(a.ignorate), inCoda: righe(a.inCoda),
    }).toEqual({
      entrano: [2, 5, 6, 8, 9, 15], presenti: [3], dubbi: [4, 11, 12, 14], scartate: [10, 13], ignorate: [7], inCoda: [],
    });
  });

  it('nuovo incarico: persona nuova con nazionalità; fonte col nome del dominio; il resto nella nota', async () => {
    const a = await anteprima(RIGHE);
    expect(proposta(a, 2)).toEqual({
      contenuto: {
        tipo: 'nuovo-incarico', prima: null,
        dopo: {
          persona: { nome: 'Leonardo', cognome: 'Bressanelli', nazionalita: 'Italia' },
          clubId: 'atalanta', ruoloId: 'direttore-generale', dalla: '2026-27',
        },
      },
      fonte: {
        tipo: 'sito-ufficiale', nome: 'atalanta-esempio.it', url: 'https://www.atalanta-esempio.it/societa',
        verificatoIl: '2026-12-20',
      },
      attendibilita: 'alta',
      nota: 'Verificato il 20/12/2026 · LinkedIn: https://www.linkedin.com/in/esempio-bressanelli',
    });
    expect(voce(a, 2).testo).toBe('Leonardo Bressanelli · Direttore generale · Atalanta');
  });

  it('persona già in app: si usa la sua, con «dal» come data di inizio', async () => {
    expect(proposta(await anteprima(RIGHE), 15).contenuto).toMatchObject({
      dopo: { persona: { id: 'p-0022' }, clubId: 'monza', dalla: '2026-27', inizio: '2026-07-01' },
    });
  });

  it('vacante: chiude il titolare; senza attendibilità la sceglie l’Admin', async () => {
    const a = await anteprima(RIGHE);
    expect(proposta(a, 5)).toMatchObject({
      contenuto: {
        tipo: 'ruolo-vacante', prima: { incaricoId: 'inc-0105' },
        dopo: { clubId: 'monza', ruoloId: 'allenatore', stagione: '2026-27', dal: '2026-12-12', nota: 'Esonero' },
      },
      attendibilita: 'da-verificare',
    });
    expect(voce(a, 5).motivo).toContain('Attendibilità da scegliere in coda.');
  });

  it('«al» su un incarico aperto: uscita', async () => {
    expect(proposta(await anteprima(RIGHE), 6).contenuto).toEqual(
      { tipo: 'uscita', prima: { incaricoId: 'inc-0022' }, dopo: { fine: '2026-12-10' } });
  });

  it('da verificare e conferma interna', async () => {
    const a = await anteprima(RIGHE);
    expect(proposta(a, 8).attendibilita).toBe('da-verificare');
    expect(proposta(a, 9).fonte).toEqual(
      { tipo: 'conferma-interna', nome: 'Conferma interna del team', verificatoIl: '2026-12-20' });
  });

  it('ogni motivo è una frase', async () => {
    const a = await anteprima(RIGHE);
    expect(voce(a, 3).motivo).toBe('È già in carica.');
    expect(voce(a, 4).motivo).toBe('Il ruolo è occupato da Silvia Ottonello: serve prima un’uscita.');
    expect(voce(a, 10).motivo).toBe('Manca: Attendibilità.');
    expect(voce(a, 11).motivo).toBe('Il ruolo «Responsabile area tecnica» non corrisponde a nessun ruolo dell’app.');
    expect(voce(a, 12).motivo).toContain('Il più simile è «Atalanta»');
    expect(voce(a, 13).motivo).toBe('Manca: Fonte (link).');
    expect(voce(a, 14).motivo).toBe('In app ci sono 2 persone con questo nome: non so quale sia.');
  });

  it('le proposte hanno la forma che la coda e la funzione di approvazione accettano', async () => {
    const { entrano } = await anteprima(RIGHE);
    for (const { proposta: p } of entrano) {
      expect(leggiContenuto(p.contenuto.tipo, JSON.parse(JSON.stringify(p.contenuto))).problemi).toEqual([]);
      expect(leggiFonte(p.fonte).problemi).toEqual([]);
    }
    const d = caricaDatiDemo();
    let catalogo: Catalogo = { ...d, ruoli: d.ruoli, fonti: d.fonti };
    let n = 0;
    for (const { proposta: p } of entrano) {
      const attendibilita = p.attendibilita === 'da-verificare' ? 'media' as const : p.attendibilita;
      catalogo = applicaProposta(catalogo, inAttesa({ ...p, attendibilita }), '2026-12-23', (k) => `${k}-x${++n}`);
    }
    // Approvate tutte, lo stesso file non ha più niente da mettere in coda.
    expect(catalogo.incarichi.length).toBe(d.incarichi.length + 4);
    expect(catalogo.vacanti.length).toBe(d.vacanti.length + 1);
  });
});

describe('contese e doppioni', () => {
  it('due nomi per un ruolo singolo: tutti e due dubbi; in un ruolo multiplo entrano', async () => {
    const due = (ruolo: string) => [riga({ ruolo }), riga({ ruolo, nome: 'Anna', cognome: 'Seconda' })];
    const singolo = await anteprima(due('Direttore generale'));
    expect(righe(singolo.dubbi)).toEqual([2, 3]);
    expect(singolo.dubbi[0].motivo).toContain('riga 3');
    expect(righe((await anteprima(due('Co-presidente'))).entrano)).toEqual([2, 3]);
  });

  it('più nomi in una cella', async () => {
    const a = await anteprima([riga({ cognome: 'Bressanelli / Rossi' })]);
    expect(a.dubbi[0].motivo).toContain('una riga per persona');
  });

  it('due righe uguali: vale la verifica più recente, l’altra fonte resta nella nota', async () => {
    const a = await anteprima([
      riga({ data_verifica: '2026-12-01', fonte_url: 'https://www.giornale-esempio.it/vecchio', tipo_fonte: 'Articolo' }),
      riga({ data_verifica: '2026-12-20' }),
    ]);
    expect(righe(a.entrano)).toEqual([3]);
    expect(a.scartate).toEqual([expect.objectContaining({ riga: 2, motivo: 'Doppione della riga 3.' })]);
    expect(a.entrano[0].proposta.nota).toContain('Altra fonte: https://www.giornale-esempio.it/vecchio');
  });

  it('la stessa persona nuova in due ruoli: la seconda aspetta, altrimenti nascerebbero due persone', async () => {
    const a = await anteprima([riga(), riga({ ruolo: 'Direttore operativo' })]);
    expect(righe(a.entrano)).toEqual([2]);
    expect(a.dubbi[0].motivo).toContain('della riga 2');
  });

  it('contro la coda: la stessa proposta è «già in coda», un’altra per lo stesso posto è un dubbio', async () => {
    const [uno] = (await anteprima([riga()])).entrano;
    const coda = [inAttesa(uno.proposta)];
    expect(righe((await anteprima([riga({ attendibilita: 'Media' })], coda)).inCoda)).toEqual([2]);
    const altro = await anteprima([riga({ nome: 'Anna', cognome: 'Seconda' })], coda);
    expect(altro.dubbi[0].motivo).toBe('In coda c’è già un’altra proposta per questo ruolo: decidila prima.');
    // Scartata o approvata non conta più come «in coda».
    expect(righe((await anteprima([riga()], [{ ...coda[0], stato: 'scartata' }])).entrano)).toEqual([2]);
  });

  it('uscita e vacante insieme: l’incarico lo chiude l’uscita, con la sua data', async () => {
    const allenatore = { club: 'Monza', ruolo: 'Allenatore prima squadra' };
    const a = await anteprima([
      riga({ ...allenatore, stato: 'Vacante', nome: '', cognome: '' }),
      riga({ ...allenatore, nome: 'Silvia', cognome: 'Galbiati', al: '2026-12-10' }),
    ]);
    expect(proposta(a, 2).contenuto).toMatchObject({ tipo: 'ruolo-vacante', prima: {} });
    expect(voce(a, 2).motivo).toContain('Approva prima l’uscita (riga 3)');
    expect(proposta(a, 3).contenuto).toMatchObject({ tipo: 'uscita', prima: { incaricoId: 'inc-0105' } });
  });
});

describe('dati che non tornano', () => {
  it.each([
    [{ data_verifica: '31/02/2026' }, 'La data «Data verifica» non è valida'],
    [{ dal: 'estate' }, 'La data «Dal» non è valida'],
    [{ dal: '2027-08-01' }, 'viene dopo la stagione'],
    [{ al: '2026-12-10' }, 'lo Storico non si può ancora importare'],
    [{ ruolo: 'Altro (scrivi l’incarico nella colonna N)', incarico_originale: 'Capo area' }, '«Capo area»'],
    [{ fonte_url: 'atalanta-esempio.it/societa' }, 'indirizzo web completo'],
    [{ attendibilita: 'Confermato' }, 'L’attendibilità deve essere'],
    [{ stagione: '2026/27' }, 'La stagione va scritta'],
    [{ stagione: '2025-26' }, 'l’app è sulla 2026-27'],
    [{ ruolo: 'Scout U16/U15', qualifica: 'U99' }, 'non è tra quelle ammesse'],
  ] as [RigaDiProva, string][])('%o → dubbio', async (altro, motivo) => {
    const a = await anteprima([riga(altro)]);
    expect(a.entrano).toEqual([]);
    expect(a.dubbi[0].motivo).toContain(motivo);
  });

  it('un ruolo riconosciuto ma che il database non ha ancora va tra i dubbi', async () => {
    const senza = { ...tabelle, ruoli: tabelle.ruoli.filter((r) => r.id !== 'vice-responsabile-settore-giovanile') };
    const file = await leggiFile(fileDiProva('prova.csv', csvDaRighe([riga({ ruolo: 'Vice responsabile SG' })])));
    expect(preparaAnteprima(file, senza, []).dubbi[0].motivo).toContain('non c’è ancora nell’app');
  });

  it('la squadra seguita viene dall’etichetta (la più alta); sugli altri ruoli resta nella nota', async () => {
    const scout = await anteprima([riga({ ruolo: 'Scout U18/U17' })]);
    expect(scout.entrano[0].proposta.contenuto).toMatchObject({ dopo: { ruoloId: 'scouting-settore-giovanile', qualifica: 'U18' } });
    const dg = await anteprima([riga({ qualifica: 'Primavera' })]);
    expect(dg.entrano[0].proposta.contenuto).not.toHaveProperty('dopo.qualifica');
    expect(dg.entrano[0].proposta.nota).toContain('Squadra indicata: Primavera');
  });

  it('LinkedIn: senza i parametri del link copiato; un indirizzo scritto male non ferma l’anteprima', async () => {
    const a = await anteprima([
      riga({ linkedin: 'https://it.linkedin.com/in/esempio?utm_source=share' }),
      riga({ ruolo: 'Patron', nome: 'Anna', cognome: 'Seconda', fonte_url: 'https://www.atalanta-esempio.it/a%E0%A4%A' }),
    ]);
    expect(a.entrano[0].proposta.nota).toContain('LinkedIn: https://it.linkedin.com/in/esempio');
    expect(a.entrano[0].proposta.nota).not.toContain('utm');
    expect(righe(a.entrano)).toEqual([2, 3]);
  });

  it('una sola stagione per file', async () => {
    await expect(anteprima([riga(), riga({ stagione: '2025-26' })])).rejects.toThrow('più stagioni (2025-26, 2026-27)');
  });

  it('l’esempio della specifica: club inventati, quindi nessuna riga entra senza che si dica perché', async () => {
    const a = preparaAnteprima(await leggiFile(fileDiProva('esempio-import.csv', esempio)), tabelle, []);
    expect(a.entrano).toEqual([]);
    expect(a.ignorate).toHaveLength(1);
    expect(a.dubbi.length + a.scartate.length).toBe(11);
    expect([...a.dubbi, ...a.scartate].every((v) => v.motivo)).toBe(true);
  });
});

describe('nessun recapito', () => {
  const telefono = ['333', '1234567'].join(' ');
  const posta = ['mario.prova', 'posta-inventata.it'].join('@');
  const pulito = (cosa: unknown) => {
    const tutto = JSON.stringify(cosa);
    for (const vietato of ['1234567', 'posta-inventata', 'mario.prova']) expect(tutto).not.toContain(vietato);
  };

  it('colonne vietate piene: niente nell’anteprima, nelle proposte o negli errori; solo il numero', async () => {
    const testate = [...COLONNE, 'Telefono', 'Email'];
    const valori = (r: RigaDiProva) => [...COLONNE.map((c) => r[c] ?? ''), telefono, posta];
    const file = await leggiFile(fileDiProva('a.csv', csv(testate, [valori(riga()), valori(riga({ club: 'Boh' }))])));
    const a = preparaAnteprima(file, tabelle, []);
    expect(a.celleScartate).toBe(4);
    pulito(a);
    await expect(leggiFile(fileDiProva('a.csv', csv(['Telefono', 'Email'], [[telefono, posta]]))))
      .rejects.toSatisfy((e: Error) => !e.message.includes('1234567') && !e.message.includes('posta'));
  });

  it('un recapito scritto in una colonna ammessa non passa', async () => {
    const a = await anteprima([
      riga({ note: `chiamare ${telefono}`, incarico_originale: posta, linkedin: 'https://www.instagram.com/mario.prova' }),
      riga({ nome: telefono, ruolo: 'Direttore operativo' }),
      riga({ cognome: posta, ruolo: 'Patron' }),
      riga({ ruolo: 'Presidente', fonte_url: ['https://', 'wa', '.me/393331234567'].join('') }),
    ]);
    pulito(a);
    expect(righe(a.entrano)).toEqual([2]);
    expect(righe(a.scartate)).toEqual([3, 4, 5]);
    expect(a.celleScartate).toBe(6);
    expect(a.entrano[0].proposta.nota).toBe('Verificato il 20/12/2026');
  });
});

describe('campi per Italia ed estero', () => {
  const nuova = async (altro: RigaDiProva) => (await anteprima([riga(altro)])).entrano[0];

  it('qualifica ufficiale, area e responsabile stanno nei loro campi, non nella nota', async () => {
    const v = await nuova({
      incarico_originale: 'Head of Recruitment', area_geografica: 'italy; Spagna / IT, spagna',
      responsabile_diretto: 'Nessuno Inventato',
    });
    expect(v.proposta.contenuto).toMatchObject({
      dopo: { dicitura: 'Head of Recruitment', area: ['Italia', 'Spagna'], responsabile: 'Nessuno Inventato' },
    });
    expect(v.proposta.nota).toBe('Verificato il 20/12/2026');
  });

  it('senza i tre campi la proposta non li ha (i file di prima valgono)', async () => {
    const v = await nuova({});
    expect(Object.keys(v.proposta.contenuto.dopo!)).toEqual(['persona', 'clubId', 'ruoloId', 'dalla']);
  });

  it('il responsabile che non si trova si avvisa, senza fermare la riga', async () => {
    const v = await nuova({ responsabile_diretto: 'Nessuno Inventato' });
    expect(v.motivo).toContain('Non trovo «Nessuno Inventato»');
  });

  it('nessun avviso se il responsabile è in carica nel club o è in un’altra riga del file', async () => {
    // Roberto Sormani è il presidente dell’Atalanta.
    expect((await nuova({ responsabile_diretto: 'roberto sormani' })).motivo).toBe('Persona nuova.');
    const a = await anteprima([
      riga({ responsabile_diretto: 'Capo Fittizio' }),
      riga({ ruolo: 'Direttore tecnico', nome: 'Capo', cognome: 'Fittizio' }),
    ]);
    expect(a.entrano.map((v) => v.motivo)).toEqual(['Persona nuova.', 'Persona nuova.']);
  });

  it('un recapito in uno dei tre campi si scarta, la riga resta', async () => {
    const a = await anteprima([riga({ responsabile_diretto: `Mario ${['333', '1234567'].join(' ')}`, area_geografica: 'Italia' })]);
    expect(a.celleScartate).toBe(1);
    expect(a.entrano[0].proposta.contenuto).not.toHaveProperty('dopo.responsabile');
    expect(a.entrano[0].proposta.contenuto).toMatchObject({ dopo: { area: ['Italia'] } });
  });

  it('su un’uscita la qualifica ufficiale resta nella nota', async () => {
    const a = await anteprima([
      riga({ ruolo: 'DS', nome: 'Nicola', cognome: 'Redaelli', al: '2026-12-10', incarico_originale: 'Sporting Director' }),
    ]);
    expect(a.entrano[0].proposta.contenuto.tipo).toBe('uscita');
    expect(a.entrano[0].proposta.nota).toContain('Nel file: Sporting Director');
  });

  it('per chi è già in carica l’import dice che non cambia i dati', async () => {
    const a = await anteprima([riga({ ruolo: 'Presidente', nome: 'Roberto', cognome: 'Sormani', area_geografica: 'Italia' })]);
    expect(a.presenti[0].motivo).toContain('non cambia i dati');
  });

  it('una data di verifica nel futuro va tra i dubbi', async () => {
    const file = await leggiFile(fileDiProva('prova.csv', csvDaRighe([riga({ data_verifica: '2026-12-21' })])));
    expect(preparaAnteprima(file, tabelle, [], '2026-12-20').dubbi[0].motivo).toBe('La data di verifica è nel futuro.');
    expect(preparaAnteprima(file, tabelle, [], '2026-12-21').entrano).toHaveLength(1);
  });
});
