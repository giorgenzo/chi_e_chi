import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  generaAggiunta, generaSeme, IMPRONTE, improntaSemina, leggiAggiunta, leggiIngresso, letterale, MAX_BYTE, RADICE, testoConteggi, testoConteggiAggiunta, testoControllo, testoControlloAggiunta, V03B, CODA_RUOLI, generaRuoli, ESTERO, generaEstero, leggiEstero, testoConteggiEstero,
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

describe('semina SQL: aggiunta di v0.3b (club reali)', () => {
  const ingressoNuovo = leggiAggiunta();
  const aggiunta = generaAggiunta(ingressoNuovo);
  const sql = aggiunta.file.map((f) => f.sql).join('\n');
  const senzaCommenti = (t: string) => t.split('\n').filter((r) => !r.startsWith('--')).join('\n');

  it('inserisce 214 club, 224 partecipazioni, Serie B e C con i suoi gironi', () => {
    expect(Object.fromEntries(aggiunta.conteggi)).toEqual({
      competizioni: 2,
      gironi: 3,
      club: 214,
      partecipazioni: 224,
      classifiche: ingressoNuovo.classifiche.length,
      righe_classifica: ingressoNuovo.classifiche.flatMap((c) => c.righe).length,
    });
  });

  it('è solo additiva: ogni istruzione è un inserimento che lascia stare le righe già presenti', () => {
    const istruzioni = aggiunta.file.flatMap((f) => senzaCommenti(f.sql).split(';\n').map((i) => i.trim()).filter(Boolean));
    expect(istruzioni.length).toBeGreaterThan(0);
    for (const i of istruzioni) {
      expect(i).toMatch(/^insert into public\.\w+ /);
      expect(i.endsWith('on conflict do nothing')).toBe(true);
    }
    expect(senzaCommenti(sql)).not.toMatch(/\b(update|delete|truncate|drop|alter)\b/i);
  });

  it('non inserisce dati di persone né ripete righe della semina di v0.3a', () => {
    expect(sql).not.toMatch(/insert into public\.(persone|fonti|incarichi|ruoli_vacanti|periodi_calciatore|organizzazioni) /);
    const gia = new Set(ingresso.club.club.map((c) => c.id));
    for (const c of ingressoNuovo.club.club) expect(gia.has(c.id), c.id).toBe(false);
  });

  it('l’unico file che modifica attiva i soli 8 gironi di Serie D, e solo se ancora chiusi', () => {
    const righe = senzaCommenti(aggiunta.aggiornamento.sql);
    const istruzioni = righe.split(';\n').map((i) => i.trim()).filter(Boolean);
    expect(istruzioni).toHaveLength(8);
    V03B.gironiAttivati['serie-d'].forEach((id, i) => {
      expect(istruzioni[i]).toMatch(/^update public\.gironi set incluso = true, zone = /);
      expect(istruzioni[i]).toContain(`where competizione_id = 'serie-d' and id = '${id}' and not incluso`);
    });
  });

  it('i file salvati sono quelli attuali, di al massimo 40 KB, con la licenza solo sulle classifiche', () => {
    const cartella = join(RADICE, 'supabase/seed/v03b');
    const tutti = [...aggiunta.file, aggiunta.aggiornamento, generaRuoli(ingressoNuovo.struttura)];
    expect(readdirSync(cartella).filter((n) => /^\d{2}-.*\.sql$/.test(n)).sort()).toEqual(tutti.map((f) => f.nome));
    for (const f of tutti) {
      expect(readFileSync(join(cartella, f.nome), 'utf8')).toBe(f.sql);
      expect(new TextEncoder().encode(f.sql).length).toBeLessThanOrEqual(MAX_BYTE);
      expect(f.sql.includes('CC BY-SA 4.0')).toBe(/insert into public\.(classifiche|righe_classifica) /.test(f.sql));
    }
    expect(readFileSync(join(cartella, 'CONTEGGI.md'), 'utf8')).toBe(testoConteggiAggiunta(seme, aggiunta));
    expect(readFileSync(join(cartella, 'CONTROLLO.sql'), 'utf8')).toBe(testoControlloAggiunta(aggiunta));
  });
});

describe('semina SQL: ruoli per Italia ed estero', () => {
  const { struttura } = leggiAggiunta();
  const { sql } = generaRuoli(struttura);

  it('ha i 31 ruoli, 16 nuovi, tutti fuori standard e multipli tranne Club Manager', () => {
    const nuovi = struttura.ruoli.filter((r) => !(r.id in V03B.ordineRuoliDiPrima));
    expect(struttura.ruoli).toHaveLength(31);
    expect(nuovi).toHaveLength(16);
    expect(nuovi.every((r) => r.fuoriStandard)).toBe(true);
    expect(nuovi.filter((r) => !r.multiplo).map((r) => r.id)).toEqual(['club-manager']);
    expect(nuovi.map((r) => r.id)).toEqual(expect.arrayContaining([
      'vice-responsabile-settore-giovanile', 'responsabile-scouting-prima-squadra',
    ]));
    for (const area of ['prima-squadra', 'settore-giovanile']) {
      const ordini = struttura.ruoli.filter((r) => r.area === area).map((r) => r.ordine);
      expect(ordini).toEqual(ordini.map((_, i) => i + 1));
    }
    expect(struttura.ruoli.filter((r) => r.areaPredefinita === 'Italia').map((r) => r.id)).toEqual([
      'responsabile-scouting-area-italia', 'scout-area-italia', 'responsabile-scouting-giovanile-area-italia',
    ]);
  });

  it('si può rilanciare: un solo inserimento che aggiorna ordine e area predefinita', () => {
    const istruzioni = sql.split('\n').filter((r) => !r.startsWith('--')).join('\n').split(';\n').filter((i) => i.trim());
    expect(istruzioni).toHaveLength(1);
    expect(istruzioni[0].trim()).toMatch(/^insert into public\.ruoli /);
    expect(istruzioni[0].endsWith(CODA_RUOLI)).toBe(true);
  });

  it('non cambia la semina di v0.3a: i soli 15 ruoli di allora', () => {
    expect(ingresso.struttura.ruoli).toHaveLength(15);
    expect(improntaSemina(seme)).toBe(IMPRONTE.semina);
  });
});

describe('semina SQL: club dei campionati esteri', () => {
  const ingressoEstero = leggiEstero();
  const estero = generaEstero(ingressoEstero);
  const aggiunta = generaAggiunta(leggiAggiunta());
  const istruzioni = estero.file.flatMap((f) =>
    f.sql.split('\n').filter((r) => !r.startsWith('--')).join('\n').split(';\n').map((i) => i.trim()).filter(Boolean));

  it('inserisce 9 paesi, 8 competizioni, 142 club e le loro partecipazioni', () => {
    expect(Object.fromEntries(estero.conteggi)).toEqual({ paesi: 9, competizioni: 8, club: 142, partecipazioni: 142 });
  });

  it('paesi e competizioni sono proprio quelli dei club del file', () => {
    const { struttura, club } = ingressoEstero;
    const competizioni = new Set(club.partecipazioni.map((p) => p.competizioneId));
    expect([...competizioni].sort()).toEqual([...ESTERO.competizioni].sort());
    const paesi = new Set(struttura.competizioni.filter((c) => competizioni.has(c.id)).map((c) => c.paeseId));
    for (const c of club.club) paesi.add(c.paeseId);
    expect([...paesi].sort()).toEqual([...ESTERO.paesi].sort());
  });

  it('è solo additiva e si può rilanciare, senza persone, gironi né classifiche', () => {
    for (const i of istruzioni) {
      expect(i).toMatch(/^insert into public\.(paesi|competizioni|club|partecipazioni) /);
      expect(i.endsWith('on conflict do nothing')).toBe(true);
    }
  });

  it('non ripete club già seminati', () => {
    const gia = new Set([...ingresso.club.club, ...leggiAggiunta().club.club].map((c) => c.id));
    for (const c of ingressoEstero.club.club) expect(gia.has(c.id), c.id).toBe(false);
  });

  it('i file salvati sono quelli attuali, di al massimo 40 KB', () => {
    const cartella = join(RADICE, 'supabase/seed/v03b/estero');
    expect(readdirSync(cartella).sort()).toEqual([...estero.file.map((f) => f.nome), 'CONTEGGI.md'].sort());
    for (const f of estero.file) {
      expect(readFileSync(join(cartella, f.nome), 'utf8')).toBe(f.sql);
      expect(new TextEncoder().encode(f.sql).length).toBeLessThanOrEqual(MAX_BYTE);
    }
    expect(readFileSync(join(cartella, 'CONTEGGI.md'), 'utf8')).toBe(testoConteggiEstero(seme, aggiunta, estero));
  });

  it('lascia la semina di v0.3a com’era: i soli paesi e competizioni di allora', () => {
    expect(ingresso.struttura.paesi.map((p) => p.id)).toEqual(['it', 'ch', 'li']);
    expect(ingresso.struttura.competizioni.map((c) => c.id)).toEqual(['serie-a', 'serie-d', 'super-league']);
  });
});
