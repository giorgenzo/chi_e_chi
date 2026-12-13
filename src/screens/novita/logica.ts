// Le scelte della schermata Novità che non dipendono dal disegno: filtri, date e testo del riepilogo.
import {
  TIPI_CAMBIO, type FiltriNovita, type OpzioniNovita, type RiepilogoSettimana, type TipoCambio,
} from '../../domain/novita';
import type { DataIso } from '../../domain/types';
import { tempoFa } from '../../lib/date';
import { memoria } from '../../store/archivio';

const CHIAVE_FILTRI = 'novita:filtri';

/** I filtri restano finché l'app è aperta: tornando da un Profilo o da una scheda si ritrovano. */
export function leggiFiltri(): FiltriNovita {
  return (memoria.get(CHIAVE_FILTRI) as FiltriNovita | undefined) ?? {};
}

export function salvaFiltri(f: FiltriNovita): void {
  memoria.set(CHIAVE_FILTRI, f);
}

/** Sceglie un filtro (`undefined` = tutti). Cambiando paese o competizione cadono le scelte che ne dipendono. */
export function conFiltro(f: FiltriNovita, campo: keyof FiltriNovita, id: string | undefined): FiltriNovita {
  const nuovo: FiltriNovita = { ...f, [campo]: id };
  if (campo === 'paeseId') { delete nuovo.competizioneId; delete nuovo.gironeId; }
  if (campo === 'competizioneId') delete nuovo.gironeId;
  if (!id) delete nuovo[campo];
  return nuovo;
}

/** Falso se il ruolo scelto non esiste nella competizione scelta: il filtro va tolto. */
export function ruoloValido(f: FiltriNovita, o: OpzioniNovita): boolean {
  return !f.ruoloId || o.ruoli.some((r) => r.id === f.ruoloId);
}

/** Per le chiavi di cache del servizio dati. */
export function chiaveFiltri(f: FiltriNovita): string {
  return [f.paeseId, f.competizioneId, f.gironeId, f.ruoloId].map((x) => x ?? '').join('|');
}

/** "3 giorni fa", contando dalla data di riferimento dei dati (non da quella del telefono). */
export function quando(data: DataIso, oggi: DataIso): string {
  const mezzogiorno = (d: DataIso) => new Date(`${d.slice(0, 10)}T12:00:00`);
  return tempoFa(mezzogiorno(data).toISOString(), mezzogiorno(oggi));
}

const PLURALI: Record<TipoCambio, [uno: string, tanti: string]> = {
  'nuovo-incarico': ['nuovo incarico', 'nuovi incarichi'],
  uscita: ['uscita', 'uscite'],
  'ruolo-vacante': ['ruolo vacante', 'ruoli vacanti'],
  'cambio-ruolo': ['cambio di ruolo', 'cambi di ruolo'],
};

/** "2 nuovi incarichi", "1 uscita"…: solo i tipi che nella settimana ci sono. */
export function vociRiepilogo(r: RiepilogoSettimana): { tipo: TipoCambio; testo: string }[] {
  return TIPI_CAMBIO.filter((t) => r.perTipo[t] > 0)
    .map((t) => ({ tipo: t, testo: `${r.perTipo[t]} ${PLURALI[t][r.perTipo[t] === 1 ? 0 : 1]}` }));
}
