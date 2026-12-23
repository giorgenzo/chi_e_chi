// Solo per i test: un piccolo catalogo con persone e club di fantasia, e un modo per scrivere le proposte.
import { indiceDiProva } from '../domain/baseDiProva';
import type { Indice } from '../domain/indice';
import type { Fonte, Incarico, Ruolo } from '../domain/types';
import type { Catalogo } from './applica';
import type { Proposta } from './tipi';

const ruolo = (id: string, nome: string, ordine: number, altro: Partial<Ruolo> = {}): Ruolo =>
  ({ id, nome, ordine, area: 'prima-squadra', multiplo: false, ...altro });

/** Club x e y. Nel club x: Bruno Beta è direttore sportivo (da sempre), Carlo Gamma è allenatore da agosto. */
export function catalogoDiProva(): Catalogo {
  const incarichi: Incarico[] = [
    { id: 'i-ds-x', personaId: 'b', clubId: 'x', ruoloId: 'direttore-sportivo', dalla: '2025-26', fonteId: 'f', verificatoIl: '2026-12-01', attendibilita: 'alta' },
    { id: 'i-all-x', personaId: 'c', clubId: 'x', ruoloId: 'allenatore', dalla: '2026-27', inizio: '2026-08-01', fonteId: 'f', verificatoIl: '2026-12-01', attendibilita: 'alta' },
  ];
  return {
    persone: [
      { id: 'a', nome: 'Aldo', cognome: 'Alfa' }, { id: 'b', nome: 'Bruno', cognome: 'Beta' },
      { id: 'c', nome: 'Carlo', cognome: 'Gamma' },
    ],
    club: [{ id: 'x', nome: 'Ics', citta: 'Ics', paeseId: 'it' }, { id: 'y', nome: 'Ipsilon', citta: 'Ipsilon', paeseId: 'it' }],
    ruoli: [
      ruolo('direttore-generale', 'Direttore generale', 1),
      ruolo('direttore-sportivo', 'Direttore sportivo', 2),
      ruolo('scouting-prima-squadra', 'Scouting', 3, { multiplo: true, conQualifica: true }),
      ruolo('allenatore', 'Allenatore prima squadra', 4),
    ],
    fonti: [{ id: 'f', nome: 'Comunicato di prova', tipo: 'comunicato', indirizzo: 'fonte.prova' }],
    incarichi,
    vacanti: [],
  };
}

/** I dati su cui calcolano Novità e Profilo, a partire dal catalogo. */
export function indiceDelCatalogo(c: Catalogo): Indice {
  return indiceDiProva({
    persone: c.persone,
    incarichi: c.incarichi,
    vacanti: c.vacanti,
    // «Conferma interna» non è un tipo di fonte del dominio e non ha indirizzo: come in mappe.ts.
    fonti: c.fonti.map((f) => ({ id: f.id, nome: f.nome, tipo: f.tipo as Fonte['tipo'], indirizzo: f.indirizzo ?? '' })),
  });
}

const FONTE = { tipo: 'comunicato', nome: 'Comunicato del club', url: 'club.example/comunicato' } as const;

/** Una proposta in attesa, «alta», con una fonte; si cambia ciò che serve. */
export function proposta(id: string, contenuto: NonNullable<Proposta['contenuto']>, altro: Partial<Proposta> = {}): Proposta {
  return {
    id, tipo: contenuto.tipo, stato: 'in-attesa', contenuto, fonte: FONTE, attendibilita: 'alta', problemi: [],
    creataDa: 'utente-1', creataIl: '2026-12-10T10:00:00.000Z', ...altro,
  };
}
