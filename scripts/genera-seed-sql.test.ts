import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  generaSeme, IMPRONTE, improntaSemina, leggiIngresso, letterale, MAX_BYTE, RADICE, testoConteggi, testoControllo,
} from './genera-seed-sql.ts';

const ingresso = leggiIngresso();
const seme = generaSeme(ingresso);
const tuttoSql = seme.file.map((f) => f.sql).join('\n');

/** Righe per tabella contate nell'SQL prodotto, non in quello che il generatore dichiara. */
function righeNelSql(): Record<string, number> {
  const righe: Record<string, number> = {};
  let tabella = '';
  for (const riga of tuttoSql.split('\n')) {
    const inizio = /^insert into public\.(\w+) /.exec(riga);
    if (inizio) tabella = inizio[1];
    else if (riga.startsWith('  (')) righe[tabella] = (righe[tabella] ?? 0) + 1;
  }
  return righe;
}

describe('semina SQL', () => {
  it('ha in ogni tabella tante righe quante ne hanno i JSON', () => {
    const { struttura, club, classifiche, generati } = ingresso;
    expect(righeNelSql()).toEqual({
      organizzazioni: 1,
      paesi: struttura.paesi.length,
      competizioni: struttura.competizioni.length,
      gironi: struttura.competizioni.flatMap((c) => c.gironi).length,
      ruoli: struttura.ruoli.length,
      club: club.club.length,
      partecipazioni: club.partecipazioni.length,
      classifiche: classifiche.length,
      righe_classifica: classifiche.flatMap((c) => c.righe).length,
      persone: generati.persone.length,
      fonti: generati.fonti.length,
      incarichi: generati.incarichi.length,
      ruoli_vacanti: generati.vacanti.length,
      periodi_calciatore: generati.carriere.length,
    });
    expect(Object.fromEntries(seme.conteggi)).toEqual(righeNelSql());
  });

  it('ha i numeri dei dati demo di oggi', () => {
    expect(righeNelSql()).toMatchObject({
      persone: 468, fonti: 297, incarichi: 1146, ruoli_vacanti: 6, periodi_calciatore: 627,
    });
  });

  it('sta in file di al massimo 40 KB, numerati in ordine di dipendenza', () => {
    for (const f of seme.file) expect(new TextEncoder().encode(f.sql).length).toBeLessThanOrEqual(MAX_BYTE);
    expect(seme.file.map((f) => f.nome)).toEqual([...seme.file.map((f) => f.nome)].sort());
    const primo = (t: string) => tuttoSql.indexOf(`insert into public.${t} `);
    expect(primo('organizzazioni')).toBeLessThan(primo('club'));
    expect(primo('club')).toBeLessThan(primo('righe_classifica'));
    for (const t of ['persone', 'fonti', 'club', 'ruoli']) expect(primo(t)).toBeLessThan(primo('incarichi'));
  });

  it('è deterministica e i file salvati sono quelli attuali', () => {
    expect(generaSeme(leggiIngresso())).toEqual(seme);
    const cartella = join(RADICE, 'supabase/seed');
    const salvati = readdirSync(cartella).filter((n) => /^\d{2}-.*\.sql$/.test(n)).sort();
    expect(salvati).toEqual(seme.file.map((f) => f.nome));
    for (const f of seme.file) expect(readFileSync(join(cartella, f.nome), 'utf8')).toBe(f.sql);
    expect(readFileSync(join(cartella, 'CONTROLLO.sql'), 'utf8')).toBe(testoControllo(seme));
    expect(readFileSync(join(cartella, 'CONTEGGI.md'), 'utf8')).toBe(testoConteggi(seme));
  });

  it('ha impronte misurate proprio su questa semina, una per ogni tabella con dati', () => {
    expect(improntaSemina(seme), 'i dati sono cambiati: rimisurare IMPRONTE su Postgres 17').toBe(IMPRONTE.semina);
    expect(Object.keys(IMPRONTE.tabelle).sort()).toEqual(seme.conteggi.map(([t]) => t).sort());
    for (const md5 of Object.values(IMPRONTE.tabelle)) expect(md5).toMatch(/^[0-9a-f]{32}$/);
  });

  it('scrive la data di riferimento nell’organizzazione', () => {
    expect(tuttoSql).toContain(`('org-demo', 'Organizzazione demo', '${ingresso.generati.dataRiferimento}')`);
  });

  it('non contiene chiavi né riferimenti al progetto Supabase', () => {
    expect(tuttoSql).not.toMatch(/service_role|sb_secret|sb_publishable|eyJ[\w-]{10,}|supabase\.co/);
  });

  it('mette tutto sotto la sola «Organizzazione demo»', () => {
    expect(righeNelSql().organizzazioni).toBe(1);
  });

  it('tiene le classifiche, con la licenza, in file separati dai dati inventati', () => {
    for (const f of seme.file) {
      const classifica = /insert into public\.(classifiche|righe_classifica) /.test(f.sql);
      expect(f.sql.includes('CC BY-SA 4.0')).toBe(classifica);
    }
  });

  it('raddoppia gli apostrofi e scrive null per i valori assenti', () => {
    expect(letterale("D'Angelo")).toBe("'D''Angelo'");
    expect(letterale(undefined)).toBe('null');
  });
});
