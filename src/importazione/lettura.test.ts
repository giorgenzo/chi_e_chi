// La lettura del file: i due formati di prova (copie di quelli della specifica: nomi inventati), i limiti e le
// colonne vietate.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLONNE, leggiFile, RIGHE_MASSIME, type FileLetto } from './lettura';
import esempio from './prove/esempio-import.csv?raw';
import { csv, csvDaRighe, fileDiProva, riga } from './provaFile';
import { leggiData } from './riconoscimento';

const byteDelModello = () => new Uint8Array(readFileSync(new URL('./prove/Modello-import-Chi-e-Chi.xlsx', import.meta.url)));

/** Le righe con le date in forma unica, per confrontare due letture. */
const normali = (f: FileLetto) => f.righe.map((r) => Object.fromEntries(Object.entries(r.celle)
  .map(([c, v]) => [c, ['data_verifica', 'dal', 'al'].includes(c) ? leggiData(v) : v])));

describe('file di prova', () => {
  it('esempio-import.csv: 12 righe, numerate come nel foglio', async () => {
    const f = await leggiFile(fileDiProva('esempio-import.csv', esempio));
    expect(f.righe).toHaveLength(12);
    expect(f.righe[0]).toMatchObject({ numero: 2, celle: { club: 'Polisportiva Valle Verde', nome: 'Marco', dal: '2026-07-01' } });
    expect(f.righe.at(-1)!.numero).toBe(13);
    expect(f.celleScartate).toBe(0);
  });

  it('il modello .xlsx: legge il foglio «Incarichi» con le intestazioni del modello e le date vere di Excel', async () => {
    const f = await leggiFile(fileDiProva('Modello.xlsx', byteDelModello()));
    expect(f.righe.length).toBeGreaterThan(0);
    expect(f.celleScartate).toBe(0);
    const prima = f.righe[0];
    expect(prima.numero).toBe(2);
    expect(prima.celle).toMatchObject({
      club: 'Polisportiva Valle Verde', ruolo: 'Direttore sportivo', fonte_url: 'https://www.valleverde-esempio.it/organigramma',
      tipo_fonte: 'Sito ufficiale', attendibilita: 'Alta',
    });
    expect(prima.celle.data_verifica).toBeInstanceOf(Date);
    expect(leggiData(prima.celle.data_verifica!)).toBe('2026-12-14');
    expect(leggiData(prima.celle.dal!)).toBe('2026-07-01');
  });
});

describe('csv', () => {
  it.each([';', ','])('separatore «%s», con e senza BOM: stessa lettura', async (separatore) => {
    const testo = csv(COLONNE, [COLONNE.map((c) => riga({ note: 'una; nota, con separatori' })[c] ?? '')], separatore);
    for (const contenuto of [testo, `\uFEFF${testo}`]) {
      const f = await leggiFile(fileDiProva('a.CSV', contenuto));
      expect(f.righe).toHaveLength(1);
      expect(f.righe[0].celle).toMatchObject({ stagione: '2026-27', note: 'una; nota, con separatori' });
    }
  });

  it('le intestazioni valgono in forma tecnica o del modello, senza badare a maiuscole e accenti', async () => {
    const delModello = [
      'STAGIONE', 'Competizione', 'girone', 'Club', 'Ruolo', 'Stato', 'Nome', 'Cognome', 'attendibilita', 'Fonte (link)',
      'Tipo Fonte', 'Data verifica', 'Squadra seguita', 'Incarico come scritto dalla fonte', 'Area geografica',
      'Responsabile diretto', 'Dal', 'Al', 'NAZIONALITA', 'LinkedIn', 'Note',
    ];
    const valori = COLONNE.map((c) => riga({ qualifica: 'U17', nazionalita: 'IT' })[c] ?? '');
    const a = await leggiFile(fileDiProva('a.csv', csv(COLONNE, [valori])));
    const b = await leggiFile(fileDiProva('b.csv', csv(delModello, [valori])));
    expect(normali(b)).toEqual(normali(a));
    expect(b.celleScartate).toBe(0);
  });

  it('salta le righe vuote senza perdere la numerazione', async () => {
    const vuota = COLONNE.map(() => '');
    const piena = COLONNE.map((c) => riga()[c] ?? '');
    const f = await leggiFile(fileDiProva('a.csv', `${csv(COLONNE, [piena, vuota, piena])}\r\n`));
    expect(f.righe.map((r) => r.numero)).toEqual([2, 4]);
  });
});

describe('date', () => {
  it('AAAA-MM-GG, GG/MM/AAAA e date di Excel; una data che non esiste non diventa un’altra', () => {
    for (const v of ['2026-12-05', '05/12/2026', '5/12/2026', new Date('2026-12-05T00:00:00Z')]) {
      expect(leggiData(v)).toBe('2026-12-05');
    }
    for (const v of ['31/02/2026', '2026-13-01', '05/12/26', 'dicembre', '46370', new Date('boh')]) {
      expect(leggiData(v)).toBeNull();
    }
  });
});

describe('colonne vietate', () => {
  it('se ne contano le celle piene e il contenuto non esce dalla lettura', async () => {
    const telefono = ['333', '1234567'].join(' ');
    const posta = ['mario.prova', 'posta-inventata.it'].join('@');
    const testate = [...COLONNE, 'Telefono', 'Email', 'Instagram', 'Contatto di', telefono];
    const valori = [...COLONNE.map((c) => riga()[c] ?? ''), telefono, posta, '', 'Anna', posta];
    const f = await leggiFile(fileDiProva('a.csv', csv(testate, [valori, valori])));
    expect(f.celleScartate).toBe(8);
    const tutto = JSON.stringify(f);
    expect(tutto).not.toContain('1234567');
    expect(tutto).not.toContain('posta-inventata');
    expect(tutto).not.toContain('Anna');
  });
});

describe('file che non si leggono', () => {
  const errore = (nome: string, contenuto: string | Uint8Array) =>
    expect(leggiFile(fileDiProva(nome, contenuto))).rejects.toThrow();

  it('troppo grande: non si apre nemmeno', async () => {
    let aperto = false;
    const grande = { name: 'a.csv', size: 5 * 1024 * 1024 + 1, arrayBuffer: async () => { aperto = true; return new ArrayBuffer(0); } };
    await expect(leggiFile(grande)).rejects.toThrow('5 MB');
    expect(aperto).toBe(false);
  });

  it('troppe righe: 3000 passano, 3001 no', async () => {
    const righe = (n: number) => csvDaRighe(Array.from({ length: n }, () => riga()));
    expect((await leggiFile(fileDiProva('a.csv', righe(RIGHE_MASSIME)))).righe).toHaveLength(3000);
    await expect(leggiFile(fileDiProva('a.csv', righe(RIGHE_MASSIME + 1)))).rejects.toThrow('il massimo è 3000');
  });

  it('formato, codifica, contenuto e intestazioni', async () => {
    await errore('a.xls', 'x');
    await errore('a.xlsx', 'non è un file excel');
    // «à» in Windows-1252: non è UTF-8.
    await expect(leggiFile(fileDiProva('a.csv', new Uint8Array([0x61, 0xe0, 0x3b])))).rejects.toThrow('UTF-8');
    await expect(leggiFile(fileDiProva('a.csv', csv(COLONNE, [])))).rejects.toThrow('non ha righe');
    await expect(leggiFile(fileDiProva('a.csv', 'stagione;club\r\n2026-27;Atalanta'))).rejects.toThrow('mancano le colonne: Competizione, Ruolo');
    await expect(leggiFile(fileDiProva('a.csv', csv([...COLONNE, 'Fonte (link)'], [])))).rejects.toThrow('due volte');
    await expect(leggiFile(fileDiProva('a.csv', 'a;"b'))).rejects.toThrow();
  });
});
