/**
 * Genera src/data/demo/generati.json (persone, fonti, incarichi, carriere e vacanti INVENTATI).
 * Le date esatte si contano dalla data dell'istantanea della classifica: si rilancia dopo `npm run classifica`.
 *
 *   npm run genera-dati
 *   npm run genera-dati -- --seme 42                  prova un altro seme (non salvarlo senza motivo)
 *   npm run genera-dati -- --escludi <percorso.txt>   un nome completo per riga da non generare mai
 *
 * GENERAZIONE UFFICIALE (quella da salvare in generati.json): sempre con l'elenco privato dei dirigenti
 * e allenatori noti, che sta FUORI dal repository, nella cartella privata del progetto:
 *
 *   npm run genera-dati -- --escludi "<cartella privata>/esclusioni/nomi-noti.txt"
 *
 * L'elenco contiene nomi reali: non copiarlo nel repository, non stamparlo, non citarne il contenuto.
 * Lo script stampa solo quanti nomi contiene e quanti nomi estratti sono stati scartati perché presenti.
 * Senza --escludi il risultato è ripetibile lo stesso (lo usano i test), ma NON va salvato come ufficiale.
 * Punto d'ingresso per Node: non passa da `tsc` (usa node:fs); la logica sta in scripts/lib/generatore.ts.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDiRiferimento, generaConConteggi, type Obiettivi } from './lib/generatore.ts';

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

const cartellaClassifiche = 'src/data/demo/classifiche';
const dataRiferimento = dataDiRiferimento(
  readdirSync(join(radice, cartellaClassifiche)).filter((f) => f.endsWith('.json'))
    .map((f) => leggiJson(`${cartellaClassifiche}/${f}`)),
);

const { dati, scartatiPerEsclusione } = generaConConteggi({
  dataRiferimento,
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
  `  data di riferimento ${dati.dataRiferimento}\n` +
  `  seme ${dati.seme} · ${dati.persone.length} persone · ${dati.incarichi.length} incarichi · ` +
  `${dati.carriere.length} periodi da calciatore · ${dati.vacanti.length} vacanti · ${dati.fonti.length} fonti` +
  (fileEsclusi
    ? `\n  elenco di esclusione: ${escludiNomi.length} nomi · ${scartatiPerEsclusione} nomi estratti scartati perché presenti`
    : '\n  ATTENZIONE: generato senza elenco di esclusione (--escludi): non salvarlo come versione ufficiale'),
);
