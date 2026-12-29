// Solo per i test: le righe del database, ricavate con le stesse funzioni della semina.
// `generaSeme` produce SQL: qui lo si rilegge e lo si ritrasforma in righe, così lo script non cambia.
import { dataRiferimento } from '../../domain/novita';
import type { DatiDemo } from '../formatoFile';
import type { Tabelle } from './righe';

interface Semina {
  leggiIngresso(): unknown;
  generaSeme(ingresso: unknown): { file: { sql: string }[] };
  leggiAggiunta(): unknown;
  generaAggiunta(ingresso: unknown): { file: { sql: string }[]; aggiornamento: { sql: string } };
  generaRuoli(struttura: unknown): { sql: string };
  leggiEstero(): unknown;
  generaEstero(ingresso: unknown): { file: { sql: string }[] };
  CODA_RUOLI: string;
}

// `import.meta.glob` e non `import`: lo script usa Node, e il controllo dei tipi di `src` non lo conosce.
const [semina] = Object.values(import.meta.glob<Semina>('../../../scripts/genera-seed-sql.ts', { eager: true }));

/** Un pezzo di SQL della semina: intestazione di un insert, valore o punteggiatura. */
const PEZZO = /\s+|insert into public\.(\w+) \(([^)]*)\) values|'((?:[^']|'')*)'(::jsonb)?|(array\[)|(\]::text\[\])|(null|true|false)|(-?\d+(?:\.\d+)?)|([(),;])/y;

function leggiSql(sql: string, tabelle: Record<string, Record<string, unknown>[]>) {
  const testo = sql.split('\n').filter((r) => !r.startsWith('--')).join('\n');
  let tabella = '';
  let colonne: string[] = [];
  let riga: unknown[] | null = null;
  let lista: unknown[] | null = null;
  const metti = (valore: unknown) => (lista ?? riga)!.push(valore);
  PEZZO.lastIndex = 0;
  while (PEZZO.lastIndex < testo.length) {
    const da = PEZZO.lastIndex;
    const m = PEZZO.exec(testo);
    if (!m) throw new Error(`SQL non riconosciuto: ${testo.slice(da, da + 40)}`);
    const [, nome, elenco, stringa, json, apre, chiude, parola, numero, segno] = m;
    if (nome) {
      tabella = nome;
      colonne = elenco.split(', ');
      tabelle[tabella] ??= [];
    } else if (stringa !== undefined) {
      const valore = stringa.replaceAll("''", "'");
      metti(json ? JSON.parse(valore) : valore);
    } else if (apre) lista = [];
    else if (chiude) {
      const chiusa = lista;
      lista = null;
      metti(chiusa);
    } else if (parola) metti(JSON.parse(parola));
    else if (numero) metti(Number(numero));
    else if (segno === '(') riga = [];
    else if (segno === ')') {
      tabelle[tabella].push(Object.fromEntries(colonne.map((c, i) => [c, riga![i]])));
      riga = null;
    }
  }
}

/** Le sole modifiche ammesse: l'attivazione dei gironi (file di aggiornamento di v0.3b). */
const ATTIVA_GIRONE = /update public\.gironi set incluso = true, zone = '([^']*)'::jsonb\n {2}where competizione_id = '([^']*)' and id = '([^']*)' and not incluso;/g;

function righeDa(ingresso: unknown, tabelle: Record<string, Record<string, unknown>[]> = {}): Tabelle {
  for (const f of semina.generaSeme(ingresso).file) leggiSql(f.sql, tabelle);
  // La semina non scrive la nazionalità: nel database la colonna c'è ed è vuota.
  tabelle.persone = tabelle.persone.map((p) => ({ ...p, nazionalita: null }));
  return tabelle as unknown as Tabelle;
}

/**
 * Le righe del database caricato con le semine di oggi (dai JSON della demo): quella di v0.3a,
 * poi i file di `seed/v03b/`, inserimenti, attivazione dei gironi, ruoli per Italia ed estero e club esteri.
 */
export function righeDaiJson(): Tabelle {
  const tabelle = righeDa(semina.leggiIngresso());
  const ingressoNuovo = semina.leggiAggiunta() as { struttura: unknown };
  const { file, aggiornamento } = semina.generaAggiunta(ingressoNuovo);
  for (const f of [...file, ...semina.generaEstero(semina.leggiEstero()).file]) {
    leggiSql(f.sql.replaceAll('\non conflict do nothing', ''), tabelle as never);
  }
  for (const [, zone, competizione, id] of aggiornamento.sql.matchAll(ATTIVA_GIRONE)) {
    Object.assign(tabelle.gironi.find((g) => g.competizione_id === competizione && g.id === id)!, {
      incluso: true, zone: JSON.parse(zone),
    });
  }
  // Come `on conflict (id) do update`: i ruoli nuovi si aggiungono, di quelli di prima cambiano ordine e area.
  const nuovi: Record<string, Record<string, unknown>[]> = {};
  leggiSql(semina.generaRuoli(ingressoNuovo.struttura).sql.replace(semina.CODA_RUOLI, ''), nuovi);
  const perId = new Map(tabelle.ruoli.map((r) => [r.id, r]));
  tabelle.ruoli = (nuovi.ruoli as unknown as Tabelle['ruoli']).map((r) => ({ ...perId.get(r.id), ...r }));
  return tabelle;
}

/** Le righe di un insieme di dati qualsiasi, anche modificato da un test. */
export function righeDaDati(d: DatiDemo): Tabelle {
  const riferimento = dataRiferimento(d.classifiche);
  const comeNelFile = <T extends { verificatoIl: string }>({ verificatoIl, ...x }: T) => ({
    ...x,
    verificatoGiorniFa: (Date.parse(riferimento) - Date.parse(verificatoIl.slice(0, 10))) / 86_400_000,
  });
  return righeDa({
    struttura: { stagioneCorrente: d.stagione, paesi: d.paesi, competizioni: d.competizioni, ruoli: d.ruoli },
    club: { club: d.club, partecipazioni: d.partecipazioni },
    classifiche: d.classifiche,
    generati: {
      seme: 0,
      stagione: d.stagione,
      dataRiferimento: riferimento,
      persone: d.persone,
      fonti: d.fonti,
      incarichi: d.incarichi.map(comeNelFile),
      vacanti: d.vacanti.map(comeNelFile),
      carriere: d.carriere.map(comeNelFile),
    },
  });
}
