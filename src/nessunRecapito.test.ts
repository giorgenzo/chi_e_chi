/**
 * ADR 0002: nessun recapito nell'app. Questo test legge TUTTI i file di codice e dati
 * (src, scripts, public, index.html, vite.config.ts) e fallisce se trova telefoni, email,
 * link tel:/mailto:/WhatsApp. Controlla anche che i link apribili siano solo l'attribuzione della classifica e l'articolo di una fonte vera.
 */
import { describe, expect, it } from 'vitest';

const QUESTO_FILE = '/src/nessunRecapito.test.ts';

const file = import.meta.glob<string>(
  ['/src/**/*.{ts,tsx,js,jsx,json,css,html,svg,md}', '/scripts/**/*.{ts,js,json,md}', '/public/**/*.{svg,json,html,txt,webmanifest}', '/index.html', '/vite.config.ts'],
  { query: '?raw', import: 'default', eager: true },
);

const SEP = String.raw`[\s.\-/]?`;
const REGOLE: [string, RegExp][] = [
  ['link tel:', /\btel:/i],
  ['link sms:', /\bsms:/i],
  ['link mailto:', /mailto:/i],
  ['link WhatsApp', /wa\.me|whatsapp/i],
  ['indirizzo email', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/],
  ['numero con prefisso internazionale', new RegExp(String.raw`(\+|\b00)(39|41|423)${SEP}\d{2,4}${SEP}\d{3,4}${SEP}\d{2,4}`)],
  ['cellulare italiano', new RegExp(String.raw`\b3\d{2}${SEP}\d{3}${SEP}\d{3,4}\b`)],
  ['fisso italiano o svizzero', /\b0\d{1,3}[\s.\-/]\d{3,4}[\s.\-/]?\d{2,5}([\s.\-/]\d{2})?\b/],
];

/** Problemi trovati in un testo: [regola, estratto]. */
export function cercaRecapiti(testo: string): [string, string][] {
  const trovati: [string, string][] = [];
  for (const [nome, re] of REGOLE) {
    const m = testo.match(re);
    if (m) trovati.push([nome, m[0]]);
  }
  return trovati;
}

describe('nessun recapito nel codice e nei dati', () => {
  it('legge davvero i file (il controllo non è vuoto)', () => {
    const nomi = Object.keys(file);
    expect(nomi).toContain('/src/data/demo/generati.json');
    expect(nomi).toContain('/index.html');
    expect(nomi.some((n) => n.startsWith('/scripts/'))).toBe(true);
  });

  it('nessun telefono, email, tel:, mailto:, WhatsApp', () => {
    const problemi = Object.entries(file)
      .filter(([nome]) => nome !== QUESTO_FILE)
      .flatMap(([nome, testo]) => cercaRecapiti(testo).map(([regola, estratto]) => `${nome}: ${regola} «${estratto}»`));
    expect(problemi).toEqual([]);
  });

  it('il controllo riconosce i recapiti (prova con esempi inventati)', () => {
    for (const esempio of [
      '<a href="tel:123">', 'mailto:x', 'https://wa.me/1', 'WhatsApp', 'nome.cognome@esempio.it',
      '+39 333 123 4567', '0039 02 1234 5678', '333 1234567', '333-123-4567', '+41 91 123 45 67', '091 123 45 67', '02 12345678',
    ]) {
      expect(cercaRecapiti(esempio), esempio).not.toEqual([]);
    }
    for (const innocuo of ['2026-12-07', '#1F57B5', 'revid 148123456', 'posizione 11, punti 15', '@media (x)', 'p-0001']) {
      expect(cercaRecapiti(innocuo), innocuo).toEqual([]);
    }
  });

  // Il link "Apri articolo" del pannello Fonte si disegna solo per indirizzi web veri (vedi collegamentoFonte).
  it('i link apribili stanno solo nell\'attribuzione della classifica e nel pannello Fonte', () => {
    const conLink = Object.entries(file)
      .filter(([nome]) => nome.endsWith('.tsx') && !nome.endsWith('.test.tsx') && /\bhref\s*=/.test(file[nome]))
      .map(([nome]) => nome);
    expect(conLink).toEqual(['/src/components/Attribuzione.tsx', '/src/components/PannelloFonte.tsx']);
  });
});
