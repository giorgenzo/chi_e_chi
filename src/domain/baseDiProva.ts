// Solo per i test: una base dati minima con persone e club di fantasia.
import { creaIndice, type BaseDati } from './indice';
import type { Incarico, Persona, Ruolo } from './types';

const ruolo = (id: string, nome: string, ordine: number, altro: Partial<Ruolo> = {}): Ruolo =>
  ({ id, nome, ordine, area: 'prima-squadra', multiplo: false, ...altro });

export const persona = (id: string, nome: string, cognome: string): Persona => ({ id, nome, cognome });

let n = 0;
export const incarico = (personaId: string, clubId: string, ruoloId: string, altro: Partial<Incarico> = {}): Incarico => ({
  id: `i-${++n}`, personaId, clubId, ruoloId, dalla: '2026-27', fonteId: 'f',
  verificatoIl: '2026-12-01', attendibilita: 'alta', ...altro,
});

/** Due club in Serie di prova (girone A) e un incarico per ciascuno di quelli passati. */
export function indiceDiProva(altro: Partial<BaseDati> = {}) {
  return creaIndice({
    stagione: '2026-27',
    paesi: [{ id: 'it', nome: 'Italia', ordine: 1 }],
    competizioni: [{
      id: 'prova', paeseId: 'it', nome: 'Serie di prova', livello: 1, squadraGiovanilePrincipale: 'U19', zone: [],
      gironi: [{ id: 'A', nome: 'Girone A', incluso: true }, { id: 'B', nome: 'Girone B', incluso: false }],
    }],
    ruoli: [
      ruolo('direttore-generale', 'Direttore generale', 1, { fuoriStandard: true }),
      ruolo('direttore-sportivo', 'Direttore sportivo', 2),
      ruolo('scouting-prima-squadra', 'Scouting', 3, { multiplo: true }),
      ruolo('allenatore', 'Allenatore prima squadra', 4),
      ruolo('scouting-settore-giovanile', 'Scouting', 1, { area: 'settore-giovanile', multiplo: true }),
    ],
    club: [{ id: 'x', nome: 'Ics', citta: 'Ics', paeseId: 'it' }, { id: 'y', nome: 'Ipsilon', citta: 'Ipsilon', paeseId: 'it' }],
    partecipazioni: ['x', 'y'].map((clubId) => ({ clubId, competizioneId: 'prova', gironeId: 'A', stagione: '2026-27' })),
    persone: [persona('a', 'Aldo', 'Alfa'), persona('b', 'Bruno', 'Beta'), persona('c', 'Carlo', 'Gamma')],
    fonti: [{ id: 'f', nome: 'Comunicato di prova', tipo: 'comunicato', indirizzo: 'fonte.prova' }],
    incarichi: [], vacanti: [], carriere: [],
    ...altro,
  });
}
