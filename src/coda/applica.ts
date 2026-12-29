// Che cosa scrive nel catalogo l'approvazione di una proposta, in memoria. È il gemello TypeScript della funzione SQL
// `approva_proposta` (supabase/migrations/0004_approvazione.sql): stesse regole, stessi codici d'errore. Serve ai test
// del client (servizio in memoria) e dice in chiaro, in un posto solo, cosa fa l'approvazione. Il catalogo vero lo
// scrive solo la funzione SQL, mai il client.
import { stagioneDellaData, stagionePrecedente } from '../domain/stagioni';
import type { Club, DataIso, Fonte, Incarico, Persona, Ruolo, RuoloVacante, Stagione } from '../domain/types';
import { ErroreCoda } from './errori';
import { daVerificare, type FonteProposta, type Proposta, type TipoFonteProposta } from './tipi';

export interface FonteCatalogo extends Omit<Fonte, 'tipo' | 'indirizzo'> {
  /** Nel catalogo c'è anche la Conferma interna, che il dominio non conosce ancora. */
  tipo: TipoFonteProposta;
  indirizzo?: string;
}

export interface PersonaCatalogo extends Persona {
  nazionalita?: string;
}

/** La parte del catalogo che l'approvazione può toccare (più club e ruoli, che servono a controllare). */
export interface Catalogo {
  persone: PersonaCatalogo[];
  club: Club[];
  ruoli: Ruolo[];
  fonti: FonteCatalogo[];
  incarichi: Incarico[];
  vacanti: RuoloVacante[];
}

/** Id nuovi: un prefisso e un numero che non si ripete. */
export type GeneraId = (prefisso: 'f' | 'p' | 'inc' | 'vac') => string;

/** Titolare = senza data di fine e senza stagione finale precedente a quella indicata (`inCorso` del dominio). */
function ruoloOccupato(incarichi: Incarico[], clubId: string, ruoloId: string, dalla: Stagione): boolean {
  return incarichi.some((i) => i.clubId === clubId && i.ruoloId === ruoloId && !i.fine && (i.alla === undefined || i.alla >= dalla));
}

interface Chiusura {
  id: string;
  fine?: DataIso;
  alla: Stagione;
  fonteId: string;
  attendibilita: Incarico['attendibilita'];
  verificatoIl: DataIso;
}

/** Chiude un incarico (stagione finale, data di fine se c'è, fonte di chi lo dice). Ridà l'elenco e l'incarico chiuso. */
function chiudi(incarichi: Incarico[], c: Chiusura): { incarichi: Incarico[]; chiuso: Incarico } {
  const i = incarichi.find((x) => x.id === c.id);
  if (!i) throw new ErroreCoda('incarico-non-trovato');
  if (i.fine || (i.alla !== undefined && i.alla < c.alla)) throw new ErroreCoda('incarico-gia-concluso');
  if (c.alla < i.dalla || (c.fine && i.inizio && c.fine < i.inizio)) {
    throw new ErroreCoda('contenuto-non-valido', 'La fine dell’incarico è prima del suo inizio.');
  }
  const chiuso: Incarico = {
    ...i, ...(c.fine ? { fine: c.fine } : {}), alla: c.alla,
    fonteId: c.fonteId, verificatoIl: c.verificatoIl, attendibilita: c.attendibilita,
  };
  return { incarichi: incarichi.map((x) => (x.id === c.id ? chiuso : x)), chiuso };
}

/**
 * Applica una proposta al catalogo. Tutto o niente: se qualcosa non va lancia un `ErroreCoda` e il catalogo di
 * partenza resta com'è (qui non si modifica mai l'originale).
 */
export function applicaProposta(catalogo: Catalogo, p: Proposta, oggi: DataIso, genera: GeneraId): Catalogo {
  if (p.stato !== 'in-attesa') throw new ErroreCoda('non-in-attesa');
  if (daVerificare(p)) throw new ErroreCoda('da-verificare');
  const attendibilita = p.attendibilita as Incarico['attendibilita'];
  const c = p.contenuto;
  if (!c) throw new ErroreCoda('contenuto-non-valido', p.problemi[0]);
  if (!p.fonte) throw new ErroreCoda('fonte-mancante');
  const fonte: FonteProposta = p.fonte;
  // La data di verifica è quella della fonte; senza, oggi.
  const verificatoIl = fonte.verificatoIl ?? oggi;
  if (verificatoIl > oggi) throw new ErroreCoda('contenuto-non-valido', 'La data di verifica è nel futuro.');

  // La Fonte: si riusa quella uguale, altrimenti se ne crea una con id nuovo.
  let fonti = catalogo.fonti;
  let fonteId = fonti.find((f) => f.nome === fonte.nome && f.tipo === fonte.tipo && f.indirizzo === fonte.url)?.id;
  if (!fonteId) {
    fonteId = genera('f');
    fonti = [...fonti, { id: fonteId, nome: fonte.nome, tipo: fonte.tipo, ...(fonte.url ? { indirizzo: fonte.url } : {}) }];
  }
  let { persone, incarichi, vacanti } = catalogo;
  const ruolo = (id: string): Ruolo => {
    const r = catalogo.ruoli.find((x) => x.id === id);
    if (!r) throw new ErroreCoda('ruolo-non-trovato');
    return r;
  };
  const esisteClub = (id: string) => {
    if (!catalogo.club.some((x) => x.id === id)) throw new ErroreCoda('club-non-trovato');
  };
  const senzaVacante = (clubId: string, ruoloId: string, dalla: Stagione) =>
    vacanti.filter((v) => !(v.clubId === clubId && v.ruoloId === ruoloId && v.stagione >= dalla));

  switch (c.tipo) {
    case 'nuovo-incarico': {
      const { persona, clubId, ruoloId, dalla, inizio, qualifica, dicitura, area, responsabile } = c.dopo;
      esisteClub(clubId);
      const r = ruolo(ruoloId);
      if (qualifica && !r.conQualifica) throw new ErroreCoda('contenuto-non-valido', 'Questo ruolo non prevede una squadra seguita.');
      // Ruoli non multipli: un solo titolare. Prima l'uscita di chi c'è, poi il nuovo arrivo.
      if (!r.multiplo && ruoloOccupato(incarichi, clubId, ruoloId, dalla)) throw new ErroreCoda('ruolo-occupato');
      let personaId: string;
      if ('id' in persona) {
        if (!persone.some((x) => x.id === persona.id)) throw new ErroreCoda('persona-non-trovata');
        personaId = persona.id;
      } else {
        personaId = genera('p');
        persone = [...persone, { id: personaId, nome: persona.nome, cognome: persona.cognome, ...(persona.nazionalita ? { nazionalita: persona.nazionalita } : {}) }];
      }
      // Chi occupa il ruolo non lo lascia «Vacante»: il dominio non ammette un nome e un vacante insieme.
      vacanti = senzaVacante(clubId, ruoloId, dalla);
      incarichi = [...incarichi, {
        id: genera('inc'), personaId, clubId, ruoloId, dalla, ...(inizio ? { inizio } : {}), ...(qualifica ? { qualifica } : {}),
        ...(dicitura ? { dicitura } : {}), ...(area ? { area } : {}), ...(responsabile ? { responsabile } : {}),
        fonteId, verificatoIl, attendibilita,
      }];
      break;
    }
    case 'uscita': {
      const { fine } = c.dopo;
      const alla = c.dopo.alla ?? stagioneDellaData(fine);
      if (!alla || alla !== stagioneDellaData(fine)) {
        throw new ErroreCoda('contenuto-non-valido', 'La data di fine non cade nell’ultima stagione indicata.');
      }
      incarichi = chiudi(incarichi, { id: c.prima.incaricoId, fine, alla, fonteId, attendibilita, verificatoIl }).incarichi;
      break;
    }
    case 'ruolo-vacante': {
      const { clubId, ruoloId, stagione, dal, nota } = c.dopo;
      esisteClub(clubId);
      ruolo(ruoloId);
      if (vacanti.some((v) => v.clubId === clubId && v.ruoloId === ruoloId && v.stagione === stagione)) {
        throw new ErroreCoda('vacante-gia-presente');
      }
      // Se la proposta dice chi ha lasciato il ruolo e quell'incarico è ancora aperto, si chiude con la proposta.
      const lascia = c.prima.incaricoId ? incarichi.find((i) => i.id === c.prima.incaricoId) : undefined;
      if (c.prima.incaricoId) {
        if (!lascia) throw new ErroreCoda('incarico-non-trovato');
        if (lascia.clubId !== clubId || lascia.ruoloId !== ruoloId) {
          throw new ErroreCoda('contenuto-non-valido', 'L’incarico indicato non è di questo ruolo e club.');
        }
        if (!lascia.fine && (lascia.alla === undefined || lascia.alla >= stagione)) {
          const fine = dal ?? oggi;
          if (stagioneDellaData(fine) !== stagione) throw new ErroreCoda('contenuto-non-valido', 'Indica da quando il ruolo è vacante.');
          incarichi = chiudi(incarichi, { id: lascia.id, fine, alla: stagione, fonteId, attendibilita, verificatoIl }).incarichi;
        }
      }
      if (ruoloOccupato(incarichi, clubId, ruoloId, stagione)) throw new ErroreCoda('ruolo-con-titolare');
      vacanti = [...vacanti, {
        id: genera('vac'), clubId, ruoloId, stagione, fonteId, verificatoIl, ...(nota ? { nota } : {}), ...(dal ? { dal } : {}),
      }];
      break;
    }
    case 'cambio-ruolo': {
      const { ruoloId, dalla, inizio, dicitura, area, responsabile } = c.dopo;
      const nuovo = ruolo(ruoloId);
      // Con la data esatta il vecchio incarico finisce quel giorno; senza, con la stagione prima: una data non si inventa.
      const chiusura = chiudi(incarichi, {
        id: c.prima.incaricoId, fine: inizio, alla: inizio ? dalla : stagionePrecedente(dalla), fonteId, attendibilita, verificatoIl,
      });
      incarichi = chiusura.incarichi;
      const vecchio = chiusura.chiuso;
      if (vecchio.ruoloId === ruoloId) throw new ErroreCoda('contenuto-non-valido', 'Il ruolo nuovo è uguale a quello di prima.');
      if (!nuovo.multiplo && ruoloOccupato(incarichi, vecchio.clubId, ruoloId, dalla)) throw new ErroreCoda('ruolo-occupato');
      vacanti = senzaVacante(vecchio.clubId, ruoloId, dalla);
      incarichi = [...incarichi, {
        id: genera('inc'), personaId: vecchio.personaId, clubId: vecchio.clubId, ruoloId, dalla,
        ...(inizio ? { inizio } : {}),
        ...(dicitura ? { dicitura } : {}), ...(area ? { area } : {}), ...(responsabile ? { responsabile } : {}),
        fonteId, verificatoIl, attendibilita,
      }];
      break;
    }
  }
  return { ...catalogo, persone, fonti, incarichi, vacanti };
}
