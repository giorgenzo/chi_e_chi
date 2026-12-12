import type { RiferimentoFonte } from '../data/DataService';
import type { PostoOrganigramma, VoceIncarico } from '../domain/organigramma';
import type { RuoloVacante } from '../domain/types';

/** Cosa mostra una riga persona. */
export type ContenutoRiga =
  | { tipo: 'nome'; voce: VoceIncarico }
  | { tipo: 'discordanti'; voci: VoceIncarico[] }
  | { tipo: 'vacante'; vacante: RuoloVacante };

/**
 * Da un posto dell'organigramma alle sue righe: una per persona (con Fonti discordanti i nomi stanno
 * in una sola). Riguarda solo quel ruolo: quelli in `inPiu` si chiedono a parte, con la loro etichetta.
 */
export function righeDelPosto(posto: PostoOrganigramma): ContenutoRiga[] {
  const { stato } = posto;
  switch (stato.tipo) {
    case 'vacante': return [{ tipo: 'vacante', vacante: stato.vacante }];
    case 'nome':
      return stato.discordanti
        ? [{ tipo: 'discordanti', voci: stato.voci }]
        : stato.voci.map((voce) => ({ tipo: 'nome', voce }));
  }
}

/** Le fonti da aprire toccando una riga. */
export function fontiDellaRiga(c: ContenutoRiga): RiferimentoFonte[] {
  switch (c.tipo) {
    case 'nome': return [{ tipo: 'incarico', id: c.voce.incarico.id }];
    case 'discordanti': return c.voci.map((v) => ({ tipo: 'incarico', id: v.incarico.id }));
    case 'vacante': return [{ tipo: 'vacante', id: c.vacante.id }];
  }
}

/** La fonte da aprire toccando "Prima: …": quella dell'incarico concluso. */
export function fonteDelPrecedente(v: VoceIncarico): RiferimentoFonte[] {
  return [{ tipo: 'incarico', id: v.incarico.id }];
}
