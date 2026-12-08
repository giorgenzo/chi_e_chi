/**
 * Genera src/data/demo/generati.json (persone, fonti, incarichi e vacanti INVENTATI).
 *
 *   npm run genera-dati
 *   npm run genera-dati -- --seme 42                  prova un altro seme (non salvarlo senza motivo)
 *   npm run genera-dati -- --escludi <percorso.txt>   un nome completo per riga da non generare mai
 *
 * L'elenco di esclusione contiene nomi reali: tenerlo FUORI dal repository (es. nella cartella privata).
 * Punto d'ingresso per Node: non passa da `tsc` (usa node:fs); la logica sta in scripts/lib/generatore.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { genera, type Obiettivi } from './lib/generatore.ts';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggiJson = (percorso: string) => JSON.parse(readFileSync(join(radice, percorso), 'utf8'));

function argomento(nome: string): string | undefined {
  const i = process.argv.indexOf(nome);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const obiettivi: Obiettivi = leggiJson('scripts/obiettivi-compilazione.json');
const seme = argomento('--seme') ? Number(argomento('--seme')) : undefined;
const fileEsclusi = argomento('--escludi');
const escludiNomi = fileEsclusi
  ? readFileSync(fileEsclusi, 'utf8').split('\n').map((r) => r.trim()).filter((r) => r && !r.startsWith('#'))
  : [];

const dati = genera({
  struttura: leggiJson('src/data/demo/struttura.json'),
  club: leggiJson('src/data/demo/club.json'),
  obiettivi,
  escludiNomi,
  seme,
});

const uscita = join(radice, 'src/data/demo/generati.json');
writeFileSync(uscita, JSON.stringify(dati, null, 2) + '\n');
console.log(
  `Scritto ${uscita}\n` +
  `  seme ${dati.seme} · ${dati.persone.length} persone · ${dati.incarichi.length} incarichi · ` +
  `${dati.vacanti.length} vacanti · ${dati.fonti.length} fonti` +
  (escludiNomi.length ? ` · ${escludiNomi.length} nomi esclusi` : ''),
);
