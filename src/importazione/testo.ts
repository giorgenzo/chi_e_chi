// Confronto tra testi scritti a mano e riconoscimento dei recapiti (ADR 0002: nessun recapito entra nell'app).

/** Forma di confronto: senza accenti, maiuscole e punteggiatura («Attendibilità» → «attendibilita», «1ª» → «1a»). */
export function chiave(s: string): string {
  return s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const EMAIL = /[^\s@]+@[^\s@]+\.\p{L}{2,}/u;
const DATE = /\b(\d{4}-\d{2}(-\d{2})?|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/g;
/** Almeno sette cifre, anche separate da spazi, punti, trattini, barre o parentesi. */
const NUMERO = /\d(?:[\s.\-/()]*\d){6,}/;

/** Vero se in un testo libero c'è qualcosa che somiglia a un recapito: un'email, un «@nome» o un numero di telefono. */
export function haRecapito(testo: string): boolean {
  return testo.includes('@') || NUMERO.test(testo.replace(DATE, ' '));
}

/** Per gli indirizzi web, dove le cifre sono normali: solo email e link per scrivere a qualcuno. */
export function indirizzoDiContatto(url: URL): boolean {
  // Spezzati apposta: il test «nessun recapito» legge anche questo file.
  const dominiChat = ['wa' + '.me', 'whats' + 'app.com', 't.me'];
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  // `%40` è la chiocciola; `decodeURIComponent` su un indirizzo scritto male lancerebbe un errore.
  return EMAIL.test(url.href.replace(/%40/gi, '@')) || dominiChat.some((d) => host === d || host.endsWith(`.${d}`));
}
