// La bozza del modulo «Aggiungi a mano» e i suoi controlli: per ogni passo cosa manca e cosa non va, e alla fine
// la Proposta di cambio. Le regole sono quelle dell'import (importazione/regole.ts); quelle solo di qui (cambio di
// ruolo, date scelte a mano) ricalcano la funzione di approvazione. Niente React e niente scritture.
import { dataValida } from '../coda/contenuto';
import type {
  AttendibilitaProposta, ContenutoProposta, FonteProposta, PersonaProposta, PropostaNuova, TipoFonteProposta, TipoProposta,
} from '../coda/tipi';
import { dataRiferimentoDi } from '../data/supabase/dataRiferimento';
import { stagioneDellaData } from '../domain/stagioni';
import {
  contesoInCoda, GIA_IN_CODA, haGiaUnUscita, inCarica, nomiNuoviInCoda, occupante, piuNomi, PIU_NOMI,
  POSTO_CONTESO_IN_CODA, preparaFonte, problemaDataVacante, RESPONSABILE_NON_TROVATO, stagioneDiInizio, stessaProposta,
  USCITA_CON_ALTRA_DATA, uscitaCheChiude, vaDAccordoConIncarico,
} from '../importazione/regole';
import { chiaveNome, leggiArea, leggiNazionalita } from '../importazione/riconoscimento';
import { chiave, haRecapito } from '../importazione/testo';
import type { Catalogo, RigaIncarico } from './catalogo';

export interface Bozza {
  tipo?: TipoProposta;
  clubId?: string;
  /** Nuovo incarico e Vacante: il ruolo da riempire. Cambio di ruolo: quello nuovo. */
  ruoloId?: string;
  qualifica: string;
  /** Uscita e cambio di ruolo: l'incarico del titolare scelto. */
  incaricoId?: string;
  nuova: boolean;
  personaId?: string;
  nome: string;
  cognome: string;
  nazionalita: string;
  /** Inizio, fine o «vacante dal», secondo il tipo. «AAAA-MM-GG» o vuota: non si inventa. */
  data: string;
  nota: string;
  fonteTipo?: TipoFonteProposta;
  fonteNome: string;
  fonteUrl: string;
  attendibilita?: AttendibilitaProposta;
  /** Quando è stata controllata la fonte: parte da oggi. */
  verificatoIl: string;
  /** Nuovo incarico e cambio di ruolo, tutti facoltativi: qualifica ufficiale, aree e responsabile diretto. */
  dicitura: string;
  area: string;
  responsabile: string;
}

/** Il giorno di oggi in Italia. */
export const oggiInItalia = () => dataRiferimentoDi({ data_riferimento: null }, new Date());

export const bozzaVuota = (oggi = oggiInItalia()): Bozza => ({
  qualifica: '', nuova: false, nome: '', cognome: '', nazionalita: '', data: '', nota: '', fonteNome: '', fonteUrl: '',
  verificatoIl: oggi, dicitura: '', area: '', responsabile: '',
});

export type Passo = 'tipo' | 'dove' | 'persona' | 'date' | 'fonte' | 'riepilogo';

export function passiPer(tipo?: TipoProposta): Passo[] {
  const persona: Passo[] = tipo === 'ruolo-vacante' ? [] : ['persona'];
  return ['tipo', 'dove', ...persona, 'date', 'fonte', 'riepilogo'];
}

export interface Blocco {
  testo: string;
  /** La scorciatoia al modulo di uscita, già compilato per quel che si sa. */
  uscita?: { clubId: string; incaricoId?: string; nome?: string };
}

export interface EsitoPasso {
  /** Campi ancora da compilare. */
  manca: string[];
  /** Ciò che non va: finché c'è non si va avanti. */
  blocchi: Blocco[];
  /** Cose da sapere, che non fermano. */
  avvisi: string[];
}

export interface Valutazione {
  passi: Passo[];
  esiti: Record<Passo, EsitoPasso>;
  /** Presente solo se non manca niente e niente blocca. */
  proposta?: PropostaNuova;
  /** La stessa proposta è già in attesa (serve dopo un invio di cui si è persa la risposta). */
  giaInCoda: boolean;
}

export const NOTA_A_MANO = 'Inserita a mano';
export const RECAPITO = 'C’è un’email o un numero di telefono: qui non può stare.';
export const RUOLO_OCCUPATO = (nome: string) => `Il ruolo è occupato da ${nome}: proponi prima l’uscita.`;
export const SI_STA_LIBERANDO = 'In coda c’è già una proposta che libera questo ruolo: approvala, poi torna qui.';
export const SU_QUESTO_INCARICO = 'In coda c’è già una proposta su questo incarico: decidila prima.';
export const SERVE_LA_DATA_DEL_CAMBIO = 'la data (l’incarico di oggi è iniziato in questa stagione)';

export const valida = (v: Valutazione, passo: Passo): boolean =>
  v.esiti[passo].manca.length === 0 && v.esiti[passo].blocchi.length === 0;

/** L'indice del primo passo da sistemare: oltre quello non si va. */
export function primoIncompleto(b: Bozza, v: Valutazione): number {
  const i = v.passi.findIndex((p) => (p === 'tipo' ? !b.tipo : !valida(v, p)));
  return i < 0 ? v.passi.length - 1 : i;
}

const pulito = (s: string) => s.replace(/\s+/g, ' ').trim();

/** La proposta in coda (o no) che tocca quell'incarico: uscita, cambio di ruolo o Vacante che lo chiude. */
const toccaIncarico = (p: ContenutoProposta, id: string) => p.tipo !== 'nuovo-incarico' && p.prima.incaricoId === id;

export function valuta(b: Bozza, x: Catalogo, oggi = oggiInItalia()): Valutazione {
  const esito = (): EsitoPasso => ({ manca: [], blocchi: [], avvisi: [] });
  const esiti: Record<Passo, EsitoPasso> = {
    tipo: esito(), dove: esito(), persona: esito(), date: esito(), fonte: esito(), riepilogo: esito(),
  };
  const v: Valutazione = { passi: passiPer(b.tipo), esiti, giaInCoda: false };
  if (!b.tipo) { esiti.tipo.manca.push('che cosa vuoi proporre'); return v; }

  const manca = (p: Passo, cosa: string) => esiti[p].manca.push(cosa);
  const blocca = (p: Passo, testo: string, uscita?: Blocco['uscita']) =>
    esiti[p].blocchi.push({ testo, ...(uscita ? { uscita } : {}) });
  const avvisa = (p: Passo, testo: string) => esiti[p].avvisi.push(testo);
  const senzaRecapiti = (p: Passo, ...testi: string[]) => {
    if (testi.some(haRecapito)) blocca(p, RECAPITO);
  };

  let data = b.data || undefined;
  if (data && !dataValida(data)) { blocca('date', 'La data non è valida.'); data = undefined; }

  /** Un ruolo singolo occupato: la scorciatoia all'uscita, se non ce n'è già una in coda. */
  const occupato = (p: Passo, chi: RigaIncarico) => {
    if (x.inAttesa.some((q) => toccaIncarico(q, chi.id))) { blocca(p, SI_STA_LIBERANDO); return; }
    const nome = x.nomeDi(chi);
    blocca(p, RUOLO_OCCUPATO(nome), { clubId: chi.club_id, incaricoId: chi.id, nome });
  };

  /** Le proposte in coda diverse da questa: se è identica si dice «già in coda», non «ce n'è un'altra». */
  const altreInCoda = (c: ContenutoProposta) => x.inAttesa.filter((p) => !stessaProposta(p, c, x.persona));

  // La fonte (uguale per tutti i tipi).
  let fonte: FonteProposta | undefined;
  if (!b.fonteTipo) manca('fonte', 'il tipo di fonte');
  else {
    const collegamento = b.fonteUrl.trim();
    const nome = pulito(b.fonteNome);
    senzaRecapiti('fonte', nome);
    if (!collegamento && b.fonteTipo !== 'conferma-interna') manca('fonte', 'l’indirizzo della fonte');
    else {
      const letta = preparaFonte(b.fonteTipo, collegamento, nome || undefined);
      if ('problema' in letta) blocca('fonte', letta.problema);
      else ({ fonte } = letta);
    }
  }
  if (!b.attendibilita) manca('fonte', 'l’attendibilità');
  if (!b.verificatoIl) manca('fonte', 'la data di verifica');
  else if (!dataValida(b.verificatoIl)) blocca('fonte', 'La data di verifica non è valida.');
  else if (b.verificatoIl > oggi) blocca('fonte', 'La data di verifica è nel futuro.');

  // Qualifica ufficiale, aree e responsabile (contano solo per chi entra in un ruolo).
  const dicitura = pulito(b.dicitura);
  const area = leggiArea(b.area);
  const responsabile = pulito(b.responsabile);
  const campi = {
    ...(dicitura ? { dicitura } : {}), ...(area.length > 0 ? { area } : {}), ...(responsabile ? { responsabile } : {}),
  };
  const controllaCampi = (clubId: string) => {
    senzaRecapiti('persona', dicitura, b.area, responsabile);
    const trovato = x.titolari(clubId).some((t) => chiave(t.nome) === chiave(responsabile));
    if (responsabile && !trovato) avvisa('persona', RESPONSABILE_NON_TROVATO(responsabile));
  };

  // Il contenuto, quando c'è abbastanza per scriverlo.
  let contenuto: ContenutoProposta | undefined;
  const club = b.clubId ? x.club(b.clubId) : undefined;
  if (!club) manca('dove', 'il club');

  if (b.tipo === 'nuovo-incarico' || b.tipo === 'ruolo-vacante') {
    const ruolo = b.ruoloId ? x.ruolo(b.ruoloId) : undefined;
    if (!ruolo) manca('dove', 'il ruolo');
    const incarichi = club && ruolo ? x.incarichi(club.id, ruolo.id) : [];
    const titolari = inCarica(incarichi, x.stagione);

    if (b.tipo === 'nuovo-incarico') {
      const inizio = stagioneDiInizio(data, x.stagione);
      const dalla = 'dalla' in inizio ? inizio.dalla : x.stagione;
      if ('problema' in inizio) blocca('date', inizio.problema);

      // La persona.
      let persona: PersonaProposta | undefined;
      let paese: string | undefined;
      if (b.nuova) {
        const nome = pulito(b.nome);
        const cognome = pulito(b.cognome);
        if (!nome) manca('persona', 'il nome');
        if (!cognome) manca('persona', 'il cognome');
        senzaRecapiti('persona', nome, cognome, b.nazionalita);
        if (piuNomi(`${nome} ${cognome}`)) blocca('persona', PIU_NOMI);
        paese = pulito(b.nazionalita) ? leggiNazionalita(pulito(b.nazionalita)) : undefined;
        if (pulito(b.nazionalita) && !paese) avvisa('persona', 'Il codice della nazionalità non esiste: entra senza.');
        if (nome && cognome) persona = { nome, cognome, ...(paese ? { nazionalita: paese } : {}) };
      } else if (b.personaId && x.persona(b.personaId)) persona = { id: b.personaId };
      else manca('persona', 'la persona');

      if (club && ruolo) {
        controllaCampi(club.id);
        const qualifica = ruolo.con_qualifica && b.qualifica ? b.qualifica : undefined;
        // Con il ruolo già occupato oggi si dice subito; con una data indietro, al passo della data.
        const chi = occupante(incarichi, ruolo, x.stagione);
        const prima = chi ?? occupante(incarichi, ruolo, dalla);
        if (prima) occupato(chi ? 'dove' : 'date', prima);
        if (persona) {
          contenuto = {
            tipo: 'nuovo-incarico', prima: null,
            dopo: {
              persona, clubId: club.id, ruoloId: ruolo.id, dalla,
              ...(data ? { inizio: data } : {}), ...(qualifica ? { qualifica } : {}), ...campi,
            },
          };
          const personaId = 'id' in persona ? persona.id : undefined;
          if (personaId && titolari.some((i) => i.persona_id === personaId)) blocca('persona', 'È già in carica in questo ruolo.');
        }
        if (x.vacante(club.id, ruolo.id)) avvisa('dove', 'Oggi il ruolo è Vacante: approvando, il nome lo sostituisce.');
        const bozzaPosto: ContenutoProposta =
          contenuto ?? { tipo: 'nuovo-incarico', prima: null, dopo: { persona: { id: '' }, clubId: club.id, ruoloId: ruolo.id, dalla } };
        if (contesoInCoda(bozzaPosto, ruolo, altreInCoda(bozzaPosto), x.incarico)) blocca('dove', POSTO_CONTESO_IN_CODA);
        if (persona && !('id' in persona)) {
          if (x.omonimi(persona).length > 0) {
            blocca('persona', 'C’è già una persona con questo nome: sceglila tra quelle in app.');
          } else if (nomiNuoviInCoda(contenuto ? altreInCoda(contenuto) : x.inAttesa).has(chiaveNome(persona))) {
            blocca('persona', 'In coda c’è già una persona nuova con questo nome: approva prima quella, ' +
              'altrimenti in app ci sarebbero due persone.');
          }
        }
      }
    } else if (club && ruolo) {
      const nota = pulito(b.nota);
      senzaRecapiti('date', nota);
      if (x.vacante(club.id, ruolo.id)) blocca('dove', 'È già segnato Vacante.');
      if (titolari.length > 1) {
        blocca('dove', `In app ci sono ${titolari.length} persone in questo ruolo: servono prima le uscite.`, { clubId: club.id });
      }
      const lascia = titolari.length === 1 ? titolari[0] : undefined;
      const problema = problemaDataVacante(data, x.stagione, lascia, lascia ? x.nomeDi(lascia) : '');
      if (problema) blocca('date', problema);
      contenuto = {
        tipo: 'ruolo-vacante',
        prima: lascia ? { incaricoId: lascia.id } : {},
        dopo: { clubId: club.id, ruoloId: ruolo.id, stagione: x.stagione, ...(data ? { dal: data } : {}), ...(nota ? { nota } : {}) },
      };
      if (contesoInCoda(contenuto, ruolo, altreInCoda(contenuto), x.incarico)) blocca('dove', POSTO_CONTESO_IN_CODA);
      if (lascia) {
        if (uscitaCheChiude(contenuto, x.inAttesa)) {
          contenuto = { ...contenuto, prima: {} };
          avvisa('dove', 'Approva prima l’uscita (in coda).');
        } else avvisa('dove', `Oggi c’è ${x.nomeDi(lascia)}: approvando, lascia il ruolo.`);
      }
    }
  } else {
    const suo = club && b.incaricoId ? x.titolari(club.id).find((t) => t.id === b.incaricoId)?.incarico : undefined;
    if (!suo) manca('persona', 'la persona');

    if (b.tipo === 'uscita') {
      if (!data) manca('date', 'la data di fine');
      if (suo && data) {
        if (stagioneDellaData(data)! > x.stagione) blocca('date', `La data di fine viene dopo la stagione ${x.stagione}.`);
        else if (!vaDAccordoConIncarico(suo, data)) {
          blocca('date', 'La data di fine non va d’accordo con l’incarico che c’è in app.');
        }
        contenuto = { tipo: 'uscita', prima: { incaricoId: suo.id }, dopo: { fine: data } };
      }
      if (suo) {
        const altre = contenuto ? altreInCoda(contenuto) : x.inAttesa;
        const suaUscita = altre.some((p) => p.tipo === 'uscita' && toccaIncarico(p, suo.id));
        if (contenuto && haGiaUnUscita(contenuto, altre)) blocca('date', USCITA_CON_ALTRA_DATA);
        else if (suaUscita) blocca('persona', SU_QUESTO_INCARICO);
        if (altre.some((p) => p.tipo === 'cambio-ruolo' && toccaIncarico(p, suo.id))) blocca('persona', SU_QUESTO_INCARICO);
      }
    } else {
      const ruolo = b.ruoloId ? x.ruolo(b.ruoloId) : undefined;
      if (!ruolo || (suo && ruolo.id === suo.ruolo_id)) manca('persona', 'il ruolo nuovo');
      const inizio = stagioneDiInizio(data, x.stagione);
      const dalla = 'dalla' in inizio ? inizio.dalla : x.stagione;
      if ('problema' in inizio) blocca('date', inizio.problema);
      if (suo) {
        // Senza data il vecchio incarico finisce con la stagione prima: se è iniziato in questa, non si può.
        if (!data && suo.dalla >= x.stagione) manca('date', SERVE_LA_DATA_DEL_CAMBIO);
        if (data && ((suo.inizio && data < suo.inizio) || dalla < suo.dalla)) {
          blocca('date', 'La data viene prima dell’inizio dell’incarico di oggi.');
        }
      }
      if (club && suo && ruolo && ruolo.id !== suo.ruolo_id) {
        controllaCampi(club.id);
        contenuto = {
          tipo: 'cambio-ruolo', prima: { incaricoId: suo.id },
          dopo: { ruoloId: ruolo.id, dalla, ...(data ? { inizio: data } : {}), ...campi },
        };
        const incarichi = x.incarichi(club.id, ruolo.id);
        const chi = occupante(incarichi, ruolo, dalla);
        if (chi) occupato('persona', chi);
        else if (inCarica(incarichi, x.stagione).some((i) => i.persona_id === suo.persona_id)) {
          blocca('persona', 'È già in carica in quel ruolo.');
        }
        if (x.vacante(club.id, ruolo.id)) avvisa('persona', 'Oggi il ruolo è Vacante: approvando, il nome lo sostituisce.');
        const altre = altreInCoda(contenuto);
        if (contesoInCoda(contenuto, ruolo, altre, x.incarico)) blocca('persona', POSTO_CONTESO_IN_CODA);
        if (altre.some((p) => toccaIncarico(p, suo.id))) blocca('persona', SU_QUESTO_INCARICO);
      }
    }
  }

  v.giaInCoda = contenuto !== undefined && x.inAttesa.some((p) => stessaProposta(p, contenuto!, x.persona));
  if (v.giaInCoda) blocca(b.tipo === 'ruolo-vacante' ? 'dove' : 'persona', GIA_IN_CODA);

  const tuttoBene = v.passi.every((p) => valida(v, p));
  if (tuttoBene && contenuto && fonte && b.attendibilita) {
    v.proposta = { contenuto, fonte: { ...fonte, verificatoIl: b.verificatoIl }, attendibilita: b.attendibilita, nota: NOTA_A_MANO };
  }
  return v;
}
