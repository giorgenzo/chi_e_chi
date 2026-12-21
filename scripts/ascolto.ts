/**
 * Ascolto dei siti dei club: segnala i possibili cambi di incarico. Non cambia nessun dato dell'app.
 *
 *   ASCOLTO_DIR=<cartella fuori da ogni repository> npm run ascolto
 *   ASCOLTO_DIR=<cartella> npm run ascolto -- --dal 2026-11-01     rilegge da una data, senza toccare la memoria
 *
 * Si lancia a mano sul Mac. Scrive avvisi.md (da leggere, il lancio più recente in cima) e visti.json.
 * Le fonti stanno in scripts/ascolto-fonti.json.
 *
 * Punto d'ingresso per Node: non passa da `tsc` (usa node:fs); la logica sta in scripts/lib/ascolto.ts.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ascolta, AVVISO_CONNESSIONE, componiSezione, controllaCartella, creaRete, ErroreAscolto, validaFonti, type Visti,
} from './lib/ascolto.ts';

const TITOLO = '# Avvisi: possibili cambi di incarico\n';

/** Percorso vero (senza collegamenti simbolici), anche se le ultime cartelle non esistono ancora. */
function percorsoVero(p: string): string {
  if (existsSync(p)) return realpathSync(p);
  return dirname(p) === p ? p : join(percorsoVero(dirname(p)), basename(p));
}

function dataChiesta(argomenti: string[]): string | undefined {
  if (!argomenti.length) return undefined;
  const [opzione, data, ...altro] = argomenti;
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(data ?? '') && !Number.isNaN(Date.parse(data))
    && new Date(data).toISOString().startsWith(data);
  if (opzione !== '--dal' || !valida || altro.length) {
    throw new ErroreAscolto('Uso: npm run ascolto [-- --dal AAAA-MM-GG]');
  }
  return data;
}

function scrivi(percorso: string, contenuto: string) {
  writeFileSync(`${percorso}.tmp`, contenuto);
  renameSync(`${percorso}.tmp`, percorso);
}

try {
  const dal = dataChiesta(process.argv.slice(2));
  const cartella = process.env.ASCOLTO_DIR ? percorsoVero(resolve(process.env.ASCOLTO_DIR)) : undefined;
  controllaCartella(cartella, existsSync);

  const elenco = join(dirname(fileURLToPath(import.meta.url)), 'ascolto-fonti.json');
  const fonti = validaFonti(JSON.parse(readFileSync(elenco, 'utf8')).fonti);

  mkdirSync(cartella!, { recursive: true });
  const fileAvvisi = join(cartella!, 'avvisi.md');
  const fileVisti = join(cartella!, 'visti.json');
  let visti: Visti = {};
  if (existsSync(fileVisti)) {
    try {
      visti = JSON.parse(readFileSync(fileVisti, 'utf8')).visti as Visti;
      if (!visti || typeof visti !== 'object') throw new Error();
    } catch {
      throw new ErroreAscolto(`${fileVisti} non è leggibile. Spostalo (perderai la memoria del già visto) e rilancia.`);
    }
  }

  console.log('Leggo le fonti, una richiesta per volta: può volerci qualche minuto…');
  const esito = await ascolta(fonti, creaRete(), { visti, dal });

  const sezione = componiSezione(esito, { adesso: new Date(), dal });
  const prima = existsSync(fileAvvisi) ? readFileSync(fileAvvisi, 'utf8').replace(TITOLO, '').trimStart() : '';
  scrivi(fileAvvisi, `${TITOLO}\n${sezione}${prima ? `\n${prima}` : ''}`);
  // La memoria si aggiorna solo dopo che gli avvisi sono scritti.
  if (!dal) scrivi(fileVisti, JSON.stringify({ visti: esito.visti }, null, 2) + '\n');

  for (const s of esito.stati) console.log(`  ${s.club}: ${s.esito} (${s.dettaglio})`);
  if (esito.problemaDiConnessione) console.log(`\n! ${AVVISO_CONNESSIONE}`);
  console.log(`\n${esito.avvisi.length} avvisi su ${esito.lette} notizie esaminate.`);
  console.log(`Da leggere: ${fileAvvisi}`);
} catch (e) {
  if (!(e instanceof ErroreAscolto)) throw e;
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
