// Ciò che un Incarico dice oltre a ruolo e nome, pronto da mostrare: qualifica ufficiale, aree e responsabile.
import { chiave } from '../importazione/testo';
import { ETICHETTE_RUOLO } from './etichetteRuolo';
import { inCorso } from './stagioni';
import type { Incarico, Persona, Ruolo, Stagione } from './types';

export interface DettagliIncarico {
  /** Qualifica ufficiale, solo se dice qualcosa in più del nome del nostro ruolo. */
  dicitura?: string;
  /** Aree di competenza: quelle dell'Incarico o, se non ne dice, quella predefinita del Ruolo. */
  area?: string[];
  /** Responsabile diretto. `personaId` solo se nel club è in carica una sola persona con quel nome. */
  responsabile?: { nome: string; personaId?: string };
}

/** Vero se la qualifica ripete il ruolo: il suo nome a schermo o una delle sue etichette. */
function ripeteIlRuolo(dicitura: string, ruolo: Ruolo, etichetta: string): boolean {
  return [etichetta, ruolo.nome, ...(ETICHETTE_RUOLO[ruolo.id] ?? [])].some((e) => chiave(e) === chiave(dicitura));
}

/** Assente se l'Incarico non ha niente da aggiungere. */
export function dettagliIncarico(o: {
  incarico: Incarico;
  ruolo: Ruolo;
  /** Nome del ruolo a schermo. */
  etichetta: string;
  stagione: Stagione;
  /** Incarichi tra cui cercare il responsabile: contano solo quelli in corso nello stesso club. */
  incarichi: Incarico[];
  persona: (id: string) => Persona | undefined;
}): DettagliIncarico | undefined {
  const { incarico: i, ruolo } = o;
  const d: DettagliIncarico = {};
  if (i.dicitura && !ripeteIlRuolo(i.dicitura, ruolo, o.etichetta)) d.dicitura = i.dicitura;
  const area = i.area ?? (ruolo.areaPredefinita ? [ruolo.areaPredefinita] : undefined);
  if (area) d.area = area;
  if (i.responsabile) {
    const cercato = chiave(i.responsabile);
    const trovati = new Set(o.incarichi
      .filter((x) => x.clubId === i.clubId && x.personaId !== i.personaId && inCorso(x, o.stagione))
      .map((x) => x.personaId)
      .filter((id) => {
        const p = o.persona(id);
        return p !== undefined && chiave(`${p.nome} ${p.cognome}`) === cercato;
      }));
    const [unico] = trovati;
    d.responsabile = { nome: i.responsabile, ...(trovati.size === 1 ? { personaId: unico } : {}) };
  }
  return Object.keys(d).length > 0 ? d : undefined;
}
