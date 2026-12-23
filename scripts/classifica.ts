/**
 * Istantanea delle classifiche da Wikipedia in italiano → src/data/demo/classifiche/*.json
 *
 *   npm run classifica
 *   npm run classifica -- --salta-errori    salta e segnala le voci che non superano i controlli
 *
 * Si esegue sul Mac prima di ogni versione, mai dal telefono. Voci, sezioni e tabella di corrispondenza
 * dei nomi stanno in scripts/classifica-voci.json; le zone restano in src/data/demo/struttura.json.
 * Poche richieste, in sequenza, con lo User-Agent del repository pubblico (nessuna email).
 * Se una voce, una sezione, una tabella o un nome non si trova, o se i conti non tornano, si ferma con
 * codice d'uscita 1 e NON scrive nessun file (nemmeno quelli delle altre classifiche).
 * Solo con --salta-errori scrive le voci che superano i controlli, lascia com'è il file di quelle
 * saltate e le elenca con il motivo.
 * I file scritti sono sotto licenza CC BY-SA 4.0, come la fonte. Dopo l'esecuzione: controllo a occhio.
 *
 * Punto d'ingresso per Node: non passa da `tsc` (usa node:fs); la logica sta in scripts/lib/classifica.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FileClub, FileStruttura } from '../src/data/formatoFile.ts';
import { chiediAWikipedia, ErroreClassifica, scaricaTutte, type VoceClassifica } from './lib/classifica.ts';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggiJson = (percorso: string) => JSON.parse(readFileSync(join(radice, percorso), 'utf8'));

const { voci } = leggiJson('scripts/classifica-voci.json') as { voci: VoceClassifica[] };
const struttura = leggiJson('src/data/demo/struttura.json') as FileStruttura;
const partecipazioni = ['club.json', 'club-reali.json']
  .flatMap((n) => (leggiJson(`src/data/demo/${n}`) as FileClub).partecipazioni);
const stagione = struttura.stagioneCorrente;

const saltaErrori = process.argv.includes('--salta-errori');

const clubDi = (voce: VoceClassifica) => partecipazioni
  .filter((p) => p.stagione === stagione && p.competizioneId === voce.competizioneId && p.gironeId === voce.gironeId)
  .map((p) => p.clubId);

let esito;
try {
  esito = await scaricaTutte(chiediAWikipedia(), voci, stagione, clubDi, { saltaErrori });
} catch (e) {
  if (e instanceof ErroreClassifica) {
    console.error(`\n✗ Classifica non aggiornata: ${e.message}\n  Nessun file è stato scritto.`);
    process.exit(1);
  }
  throw e;
}

// Si scrive solo alla fine: senza --salta-errori, solo se TUTTE le classifiche sono andate a buon fine.
for (const { voce, file, avvisi, penalizzazioni, correzioni, revisione } of esito.pronte) {
  console.log(`✓ «${voce.titolo}»${voce.gironeId ? ` girone ${voce.gironeId}` : ''} · revid ${revisione.revid} · versione del ${file.attribuzione.dataVersione} · ${file.righe.length} club`);
  for (const p of penalizzazioni) console.log(`    penalizzazione: ${p}`);
  for (const c of correzioni) console.log(`    correzione: ${c}`);
  for (const a of avvisi) console.log(`    da controllare: ${a}`);
  writeFileSync(join(radice, 'src/data/demo/classifiche', voce.file), JSON.stringify(file, null, 2) + '\n');
}
console.log(`\nScritte ${esito.pronte.length} classifiche in src/data/demo/classifiche/. Controllale a occhio prima della versione.`);
if (esito.saltate.length) {
  console.log(`\nSaltate ${esito.saltate.length} voci (i loro file non sono stati toccati):`);
  for (const { voce, motivo } of esito.saltate) console.log(`✗ ${voce.file}: ${motivo}`);
}
