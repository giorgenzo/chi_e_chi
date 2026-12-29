// Una proposta in parole: il tipo e il «prima → dopo» con nomi di persona, club e ruolo (mai id).
import { nomeRuolo } from '../domain/etichette';
import { dataEstesa } from '../lib/date';
import type { CampiIncarico, Proposta } from './tipi';
import type { Riferimenti } from './servizio';

/** Un lato del «prima → dopo»: la voce principale (di solito una persona) e le righe sotto. */
export interface Lato {
  principale: string;
  righe: string[];
}

export interface Descrizione {
  prima: Lato;
  dopo: Lato;
}

const NON_TROVATO = 'Dato non più presente nell’app';

const nomePersona = (r: Riferimenti, id: string) => {
  const p = r.persona(id);
  return p ? `${p.nome} ${p.cognome}` : 'Persona non trovata';
};
const nomeClub = (r: Riferimenti, id: string) => r.club(id)?.nome ?? 'Club non trovato';
const nomeDelRuolo = (r: Riferimenti, id: string) => {
  const ruolo = r.ruolo(id);
  return ruolo ? nomeRuolo(ruolo) : 'Ruolo non trovato';
};

/** «Direttore sportivo · Atalanta». */
const ruoloEClub = (r: Riferimenti, ruoloId: string, clubId: string) => `${nomeDelRuolo(r, ruoloId)} · ${nomeClub(r, clubId)}`;

/** «Dal 12/12/2026» se c'è la data esatta, altrimenti «Dalla stagione 2026-27». */
const dal = (stagione: string, data?: string) => (data ? `Dal ${dataEstesa(data)}` : `Dalla stagione ${stagione}`);

/** Qualifica ufficiale, aree e responsabile, se la proposta li ha. */
const campi = (d: CampiIncarico): string[] => [
  ...(d.dicitura ? [`Qualifica ufficiale: ${d.dicitura}`] : []),
  ...(d.area ? [`Segue: ${d.area.join(', ')}`] : []),
  ...(d.responsabile ? [`Risponde a: ${d.responsabile}`] : []),
];

/** L'incarico di cui parla una proposta: chi è, in che ruolo e club. */
function incarico(r: Riferimenti, id: string | undefined): Lato {
  const i = id ? r.incarico(id) : undefined;
  if (!i) return { principale: NON_TROVATO, righe: [] };
  return {
    principale: nomePersona(r, i.personaId),
    righe: [ruoloEClub(r, i.ruoloId, i.clubId), ...(i.qualifica ? [`Squadra ${i.qualifica}`] : [])],
  };
}

export function descriviProposta(p: Proposta, r: Riferimenti): Descrizione {
  const c = p.contenuto;
  if (!c) {
    return { prima: { principale: 'Proposta non leggibile', righe: p.problemi }, dopo: { principale: '—', righe: [] } };
  }
  switch (c.tipo) {
    case 'nuovo-incarico': {
      const d = c.dopo;
      const nuova = !('id' in d.persona);
      const nome = 'id' in d.persona ? nomePersona(r, d.persona.id) : `${d.persona.nome} ${d.persona.cognome}`;
      const nazionalita = 'id' in d.persona ? undefined : d.persona.nazionalita;
      return {
        prima: { principale: 'Nessun titolare', righe: [ruoloEClub(r, d.ruoloId, d.clubId)] },
        dopo: {
          principale: nome,
          righe: [
            ruoloEClub(r, d.ruoloId, d.clubId),
            ...(d.qualifica ? [`Squadra ${d.qualifica}`] : []),
            ...campi(d),
            dal(d.dalla, d.inizio),
            ...(nuova ? [`Persona nuova${nazionalita ? ` · ${nazionalita}` : ''}`] : []),
          ],
        },
      };
    }
    case 'uscita':
      return {
        prima: incarico(r, c.prima.incaricoId),
        dopo: {
          principale: 'Lascia il ruolo',
          righe: [`Il ${dataEstesa(c.dopo.fine)}`, ...(c.dopo.alla ? [`Ultima stagione ${c.dopo.alla}`] : [])],
        },
      };
    case 'ruolo-vacante': {
      const d = c.dopo;
      return {
        prima: c.prima.incaricoId ? incarico(r, c.prima.incaricoId) : { principale: 'Nessun titolare', righe: [ruoloEClub(r, d.ruoloId, d.clubId)] },
        dopo: {
          principale: 'Ruolo vacante',
          righe: [
            ruoloEClub(r, d.ruoloId, d.clubId),
            d.dal ? `Dal ${dataEstesa(d.dal)}` : `Stagione ${d.stagione}`,
            ...(d.nota ? [d.nota] : []),
          ],
        },
      };
    }
    case 'cambio-ruolo': {
      const prima = incarico(r, c.prima.incaricoId);
      const attuale = r.incarico(c.prima.incaricoId);
      return {
        prima,
        dopo: {
          principale: prima.principale,
          righe: [
            attuale ? ruoloEClub(r, c.dopo.ruoloId, attuale.clubId) : nomeDelRuolo(r, c.dopo.ruoloId),
            ...campi(c.dopo),
            dal(c.dopo.dalla, c.dopo.inizio),
          ],
        },
      };
    }
  }
}
