import type { RiferimentoFonte } from '../data/DataService';
import type { PostoOrganigramma, VoceIncarico } from '../domain/organigramma';
import type { RuoloVacante } from '../domain/types';

/** Cosa mostra una riga persona. */
export type ContenutoRiga =
  | { tipo: 'nome'; voce: VoceIncarico }
  | { tipo: 'discordanti'; voci: VoceIncarico[] }
  | { tipo: 'non-trovato' }
  | { tipo: 'vacante'; vacante: RuoloVacante };

/**
 * Da un posto dell'organigramma alle sue righe: una per persona (con Fonti discordanti i titolari stanno
 * in una sola). La scheda club ne mostra la prima; le altre si vedono nell'elenco completo.
 */
export function righeDelPosto(posto: PostoOrganigramma): ContenutoRiga[] {
  const { stato } = posto;
  switch (stato.tipo) {
    case 'non-trovato': return [{ tipo: 'non-trovato' }];
    case 'vacante': return [{ tipo: 'vacante', vacante: stato.vacante }];
    case 'nome': {
      if (!stato.discordanti) return stato.voci.map((voce) => ({ tipo: 'nome', voce }));
      // Fonti discordanti: solo i titolari sono "A o B"; chi ha una qualifica (patron…) resta una riga a sé.
      const titolari = stato.voci.filter((v) => !v.incarico.qualifica);
      const altri = stato.voci.filter((v) => v.incarico.qualifica);
      return [{ tipo: 'discordanti', voci: titolari }, ...altri.map((voce): ContenutoRiga => ({ tipo: 'nome', voce }))];
    }
  }
}

/** Le fonti da aprire toccando una riga (nessuna per Non trovato: non c'è un dato). */
export function fontiDellaRiga(c: ContenutoRiga): RiferimentoFonte[] {
  switch (c.tipo) {
    case 'nome': return [{ tipo: 'incarico', id: c.voce.incarico.id }];
    case 'discordanti': return c.voci.map((v) => ({ tipo: 'incarico', id: v.incarico.id }));
    case 'vacante': return [{ tipo: 'vacante', id: c.vacante.id }];
    case 'non-trovato': return [];
  }
}

/** La fonte da aprire toccando "Prima: …": quella dell'incarico concluso. */
export function fonteDelPrecedente(v: VoceIncarico): RiferimentoFonte[] {
  return [{ tipo: 'incarico', id: v.incarico.id }];
}
