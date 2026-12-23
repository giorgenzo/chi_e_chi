// Solo per i test: scrive un CSV nella forma del modello e lo presenta come un file scelto dal browser.
import { COLONNE, type FileScelto } from './lettura';

export type RigaDiProva = Partial<Record<(typeof COLONNE)[number], string>>;

const cella = (v: string, separatore: string) =>
  (v.includes(separatore) || /["\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

export function csv(testate: readonly string[], righe: string[][], separatore = ';'): string {
  return [testate, ...righe].map((r) => r.map((v) => cella(v, separatore)).join(separatore)).join('\r\n');
}

export const csvDaRighe = (righe: RigaDiProva[]): string =>
  csv(COLONNE, righe.map((r) => COLONNE.map((c) => r[c] ?? '')));

export function fileDiProva(nome: string, contenuto: string | Uint8Array): FileScelto {
  const byte = typeof contenuto === 'string' ? new TextEncoder().encode(contenuto) : contenuto;
  return { name: nome, size: byte.byteLength, arrayBuffer: async () => new Uint8Array(byte).buffer };
}

/** Una riga completa e valida: un nome nuovo, Direttore generale dell'Atalanta. Si cambia ciò che serve. */
export const riga = (altro: RigaDiProva = {}): RigaDiProva => ({
  stagione: '2026-27', competizione: 'Serie A', club: 'Atalanta', ruolo: 'Direttore generale', stato: 'Nome',
  nome: 'Leonardo', cognome: 'Bressanelli', attendibilita: 'Alta', fonte_url: 'https://www.atalanta-esempio.it/societa',
  tipo_fonte: 'Sito ufficiale', data_verifica: '2026-12-20', ...altro,
});
