import type { TipoCambio } from './novita';
import type { Area, Attendibilita, Club, Competizione, Girone, Persona, Ruolo, TipoZona, Zona } from './types';

export const ETICHETTA_ATTENDIBILITA: Record<Attendibilita, string> = {
  alta: 'Alta',
  media: 'Media',
  'fonti-discordanti': 'Fonti discordanti',
};

/** La frase che spiega l'etichetta, nel pannello Fonte. */
export const SPIEGAZIONE_ATTENDIBILITA: Record<Attendibilita, string> = {
  alta: 'Confermata da una fonte ufficiale o da un comunicato.',
  media: 'Riportata da una fonte secondaria identificabile.',
  'fonti-discordanti': 'Le fonti sono in contrasto: il nome resta in sospeso.',
};

export const ETICHETTA_CAMBIO: Record<TipoCambio, string> = {
  'nuovo-incarico': 'Nuovo incarico',
  uscita: 'Uscita',
  'ruolo-vacante': 'Ruolo vacante',
  'cambio-ruolo': 'Cambio di ruolo',
};

export const ETICHETTA_AREA: Record<Area, string> = {
  'prima-squadra': 'Prima squadra',
  'settore-giovanile': 'Settore giovanile',
};

export const AREE: Area[] = ['prima-squadra', 'settore-giovanile'];

export const ETICHETTA_ZONA: Record<TipoZona, string> = {
  promozione: 'Promozione',
  playoff: 'Playoff',
  salvezza: 'Salvezza',
  retrocessione: 'Retrocessione',
};

/** Le sole 4 zone di classifica ammesse. */
export const TIPI_ZONA: TipoZona[] = ['promozione', 'playoff', 'salvezza', 'retrocessione'];

/** "Playout" in Serie D, "Spareggio" in Super League, altrimenti il nome standard. */
export function etichettaZona(z: Zona): string {
  return z.etichetta ?? ETICHETTA_ZONA[z.tipo];
}

export function nomeCompleto(p: Pick<Persona, 'nome' | 'cognome'>): string {
  return `${p.nome} ${p.cognome}`;
}

/** "Allenatore {squadraGiovanile}" → "Allenatore Primavera" (o "Allenatore U21" in Svizzera). */
export function nomeRuolo(ruolo: Pick<Ruolo, 'nome'>, competizione?: Pick<Competizione, 'squadraGiovanilePrincipale'>): string {
  const squadra = competizione?.squadraGiovanilePrincipale ?? 'squadra giovanile principale';
  return ruolo.nome.replace('{squadraGiovanile}', squadra);
}

/** "Serie A", "Serie D Girone A". */
export function etichettaCompetizione(c: Pick<Competizione, 'nome'>, g?: Pick<Girone, 'nome'>): string {
  return g ? `${c.nome} ${g.nome}` : c.nome;
}

/** Iniziali dello stemma: quelle nei dati, altrimenti ricavate dal nome. */
export function siglaClub(club: Pick<Club, 'nome' | 'sigla'>): string {
  if (club.sigla) return club.sigla;
  const parole = club.nome.split(/[\s.-]+/).filter((p) => p.length > 2);
  if (parole.length >= 2) return (parole[0][0] + parole[1][0]).toUpperCase();
  return club.nome.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 2).toUpperCase();
}

/** Colori dello stemma per i club di cui non si conoscono i colori sociali: grigio neutro. */
export const COLORI_NEUTRI: [string, string] = ['#3A3A3C', '#F5F5F5'];
