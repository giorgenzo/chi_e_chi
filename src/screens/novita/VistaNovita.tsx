// La schermata Novità disegnata dai soli dati: riepilogo, filtri, elenco dei Cambi e stato vuoto.
import { Link } from 'react-router-dom';
import { EtichettaAttendibilita } from '../../components/EtichettaAttendibilita';
import { IconaFonte } from '../../components/Icone';
import { StatoVuoto } from '../../components/StatoVuoto';
import { Stemma } from '../../components/Stemma';
import { ETICHETTA_CAMBIO, etichettaCompetizione, nomeCompleto } from '../../domain/etichette';
import type { Cambio, FiltriNovita, OpzioneFiltro, OpzioniNovita, RiepilogoSettimana } from '../../domain/novita';
import type { DataIso, RiferimentoFonte } from '../../domain/types';
import { dataEstesa, giornoMese } from '../../lib/date';
import { ROTTE } from '../../lib/navigazione';
import { IconaCambio, IconaGiu, IconaNessunCambio } from './icone';
import { quando, vociRiepilogo } from './logica';

export interface DatiNovita {
  /** La data di riferimento dei dati. */
  oggi: DataIso;
  cambi: Cambio[];
  settimana: RiepilogoSettimana;
  opzioni: OpzioniNovita;
}

export function VistaNovita({ oggi, cambi, settimana, opzioni, filtri, onFiltro, onFonte }: DatiNovita & {
  filtri: FiltriNovita;
  onFiltro: (campo: keyof FiltriNovita, id: string | undefined) => void;
  onFonte: (rif: RiferimentoFonte) => void;
}) {
  return (
    <>
      <Riepilogo r={settimana} />
      <div className="novita-filtri" role="group" aria-label="Filtri">
        <Filtro nome="Paese" tutti="Tutti" valore={filtri.paeseId} opzioni={opzioni.paesi}
          onScegli={(id) => onFiltro('paeseId', id)} />
        <Filtro nome="Competizione" tutti="Tutte" valore={filtri.competizioneId} opzioni={opzioni.competizioni}
          onScegli={(id) => onFiltro('competizioneId', id)} />
        {opzioni.gironi.length > 0 && (
          <Filtro nome="Girone" tutti="Tutti" valore={filtri.gironeId} opzioni={opzioni.gironi}
            onScegli={(id) => onFiltro('gironeId', id)} />
        )}
        <Filtro nome="Ruolo" tutti="Tutti" valore={filtri.ruoloId} opzioni={opzioni.ruoli} largo
          onScegli={(id) => onFiltro('ruoloId', id)} />
      </div>
      {cambi.length === 0 ? (
        <StatoVuoto icona={<IconaNessunCambio />}
          testo={Object.values(filtri).some(Boolean) ? 'Nessun cambio con questi filtri.' : 'Nessun cambio in questo periodo.'} />
      ) : (
        <ul className="lista" aria-label="Cambi, dal più recente">
          {cambi.map((c) => <VoceCambio key={c.id} c={c} oggi={oggi} onFonte={onFonte} />)}
        </ul>
      )}
    </>
  );
}

function Riepilogo({ r }: { r: RiepilogoSettimana }) {
  return (
    <section className="novita-riepilogo" aria-label="Riepilogo della settimana">
      <h2 className="etichetta">Ultimi 7 giorni · {giornoMese(r.dal)} – {giornoMese(r.al)}</h2>
      {r.totale === 0 ? (
        <p className="nessuno">Nessun cambio</p>
      ) : (
        <ul>
          {vociRiepilogo(r).map((v) => (
            <li key={v.tipo} className={v.tipo}><IconaCambio tipo={v.tipo} size={18} /> {v.testo}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Un filtro: si vede il valore scelto (va a capo, mai tagliato) e sopra c'è il menu del telefono, trasparente.
 */
export function Filtro({ nome, tutti, valore, opzioni, onScegli, largo = false }: {
  nome: string;
  /** Voce che toglie il filtro. */
  tutti: string;
  valore: string | undefined;
  opzioni: OpzioneFiltro[];
  onScegli: (id: string | undefined) => void;
  /** Prende tutta la riga (i nomi dei ruoli sono lunghi). */
  largo?: boolean;
}) {
  const scelta = opzioni.find((o) => o.id === valore);
  return (
    <label className={`novita-filtro${largo ? ' largo' : ''}${scelta ? ' attivo' : ''}`}>
      <span className="testo">
        <span className="nome-filtro" aria-hidden="true">{nome}</span>
        <span className="valore" aria-hidden="true">{scelta?.nome ?? tutti}</span>
      </span>
      <IconaGiu />
      <select aria-label={nome} value={valore ?? ''} onChange={(e) => onScegli(e.target.value || undefined)}>
        <option value="">{tutti}</option>
        {opzioni.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
      </select>
    </label>
  );
}

function VoceCambio({ c, oggi, onFonte }: { c: Cambio; oggi: DataIso; onFonte: (rif: RiferimentoFonte) => void }) {
  return (
    <li className={`novita-cambio ${c.tipo}`}>
      <div className="intestazione">
        <span className="tipo"><IconaCambio tipo={c.tipo} /> <span className="etichetta">{ETICHETTA_CAMBIO[c.tipo]}</span></span>
        <span className="meta">{quando(c.data, oggi)}</span>
      </div>
      {c.persona ? (
        <Link className="persona" to={ROTTE.persona(c.persona.id)}>
          <span>
            {nomeCompleto(c.persona)}{' '}
            {c.attendibilita && <EtichettaAttendibilita attendibilita={c.attendibilita} />}
          </span>
        </Link>
      ) : (
        <span className="persona vacante">Vacante</span>
      )}
      <span className="ruolo">{c.ruolo}</span>
      {c.ruoloPrecedente && <span className="dettaglio">Prima: {c.ruoloPrecedente}</span>}
      <Link className="club" to={ROTTE.club(c.club.id)}>
        <Stemma club={c.club} size={28} />
        <span>
          <span className="nome-club">{c.club.nome}</span>
          <span className="dettaglio">{etichettaCompetizione(c.competizione, c.girone)}</span>
        </span>
      </Link>
      <div className="piede">
        <button type="button" className="fonte tocco" onClick={() => onFonte(c.rif)}
          aria-label={`Fonte: ${c.fonte.nome}, ${dataEstesa(c.data)}`}>
          <IconaFonte size={18} />
          <span>{c.fonte.nome} · {dataEstesa(c.data)}</span>
        </button>
        {c.persona && (
          <Link className="tasto-contorno tocco" to={ROTTE.rete(c.persona.id)}
            aria-label={`Chi conosce? La rete di ${nomeCompleto(c.persona)}`}>
            Chi conosce?
          </Link>
        )}
      </div>
    </li>
  );
}
