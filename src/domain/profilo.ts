// Profilo di una Persona: incarico attuale o ultimo, Storico e Carriera da calciatore.
// VERSIONE DI PROVA (F4): è completa quanto basta alla schermata Profilo (F5c).
import { dettagliIncarico, type DettagliIncarico } from './dettagli';
import { nomeRuolo } from './etichette';
import type { Indice } from './indice';
import { inCorso } from './stagioni';
import type {
  Attendibilita, Club, DataIso, Incarico, Persona, RiferimentoFonte, Stagione,
} from './types';

/** Un Incarico come si legge nel Profilo. */
export interface VoceStorico {
  /** Per il pannello Fonte. */
  rif: RiferimentoFonte;
  club: Club;
  /** Falso: il Club non è nella demo, si mostra come testo, non toccabile. */
  inDemo: boolean;
  ruoloId: string;
  /** Nome del ruolo a schermo: "Allenatore Primavera". */
  ruolo: string;
  dalla: Stagione;
  /** Assente = ancora in corso. */
  alla?: Stagione;
  inizio?: DataIso;
  fine?: DataIso;
  qualifica?: string;
  /** Qualifica ufficiale, aree e responsabile, se l'Incarico li ha. */
  dettagli?: DettagliIncarico;
  attendibilita: Attendibilita;
}

/** Un periodo della Carriera da calciatore. */
export interface VoceCarriera {
  rif: RiferimentoFonte;
  club: Club;
  inDemo: boolean;
  dalla: Stagione;
  alla: Stagione;
  attendibilita: Attendibilita;
}

export interface Situazione {
  /** L'Incarico attuale. */
  attuale?: VoceStorico;
  /** L'ultimo Incarico, solo se non ce n'è uno attuale. */
  ultimo?: VoceStorico;
  /** Gli Incarichi passati, dal più recente (compreso `ultimo`). */
  storico: VoceStorico[];
}

export function voceStorico(indice: Indice, i: Incarico): VoceStorico | undefined {
  const club = indice.clubPerId.get(i.clubId);
  const ruolo = indice.ruoloPerId.get(i.ruoloId);
  if (!club || !ruolo) return undefined;
  const collocazione = indice.collocazione(club.id);
  const etichetta = nomeRuolo(ruolo, collocazione?.competizione);
  const dettagli = dettagliIncarico({
    incarico: i, ruolo, etichetta, stagione: indice.stagione, incarichi: indice.incarichi,
    persona: (id) => indice.personaPerId.get(id),
  });
  return {
    rif: { tipo: 'incarico', id: i.id },
    club,
    inDemo: !!collocazione,
    ruoloId: ruolo.id,
    ruolo: etichetta,
    ...(dettagli ? { dettagli } : {}),
    dalla: i.dalla,
    alla: i.alla,
    inizio: i.inizio,
    fine: i.fine,
    qualifica: i.qualifica,
    attendibilita: i.attendibilita,
  };
}

/** Ordine dal più recente: stagione di inizio, poi di fine (in corso = la più recente), poi data. */
function dalPiuRecente(a: Incarico, b: Incarico): number {
  return b.dalla.localeCompare(a.dalla) ||
    (b.alla ?? '9999').localeCompare(a.alla ?? '9999') ||
    (b.inizio ?? '').localeCompare(a.inizio ?? '');
}

export function situazione(indice: Indice, personaId: string): Situazione {
  const suoi = indice.incarichi.filter((i) => i.personaId === personaId).sort(dalPiuRecente);
  const corrente = suoi.find((i) => inCorso(i, indice.stagione));
  const attuale = corrente && voceStorico(indice, corrente);
  const storico = suoi.filter((i) => i !== corrente).flatMap((i) => voceStorico(indice, i) ?? []);
  return { attuale, ultimo: attuale ? undefined : storico[0], storico };
}

export function carriera(indice: Indice, personaId: string): VoceCarriera[] {
  return indice.carriere
    .filter((c) => c.personaId === personaId)
    .sort((a, b) => b.dalla.localeCompare(a.dalla))
    .flatMap((c): VoceCarriera[] => {
      const club = indice.clubPerId.get(c.clubId);
      return club ? [{
        rif: { tipo: 'carriera', id: c.id }, club, inDemo: !!indice.collocazione(club.id),
        dalla: c.dalla, alla: c.alla, attendibilita: c.attendibilita,
      }] : [];
    });
}

export function personaDi(indice: Indice, id: string): Persona | undefined {
  return indice.personaPerId.get(id);
}
