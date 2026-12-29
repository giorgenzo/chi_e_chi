// «Da approvare»: il disegno. Non sa da dove vengono le proposte né cosa succede quando si approva: riceve lo
// stato (StatoCoda) e dice «approva», «scarta», «conferma come…». Così si prova senza browser.
import { useState } from 'react';
import { IconaFonte, IconaIndietro } from '../components/Icone';
import { ETICHETTA_ATTENDIBILITA, ETICHETTA_CAMBIO } from '../domain/etichette';
import type { Attendibilita } from '../domain/types';
import { dataEstesa, tempoFa } from '../lib/date';
import { ETICHETTA_TIPO_FONTE } from './contenuto';
import { descriviProposta, type Lato } from './descrizione';
import type { Riferimenti } from './servizio';
import type { FiltroCoda, StatoVista } from './StatoCoda';
import { ATTENDIBILITA_AMMESSE, daVerificare, type Proposta } from './tipi';
import './coda.css';

export const TESTO_NON_ABILITATO = 'Non hai accesso';

export interface AzioniCoda {
  onApprova(id: string, nota?: string): void;
  onScarta(id: string, nota?: string): void;
  onConferma(id: string, attendibilita: Attendibilita): void;
}

const Freccia = () => (
  <svg className="coda-freccia" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);

function BloccoLato({ etichetta, lato }: { etichetta: string; lato: Lato }) {
  return (
    <div className="coda-lato">
      <span className="etichetta">{etichetta}</span>
      <span className="coda-principale">{lato.principale}</span>
      {lato.righe.map((riga, i) => <span key={i} className="coda-riga meta">{riga}</span>)}
    </div>
  );
}

function EtichettaProposta({ p }: { p: Proposta }) {
  const a = p.attendibilita;
  if (!a || a === 'da-verificare') return <span className="attendibilita da-verificare">Da verificare</span>;
  return <span className={`attendibilita ${a}`}>{ETICHETTA_ATTENDIBILITA[a]}</span>;
}

type Apertura = 'approva' | 'scarta' | 'attendibilita' | null;

function SchedaProposta({ proposta: p, riferimenti, utenteId, ora, occupata, errore, azioni }: {
  proposta: Proposta; riferimenti: Riferimenti; utenteId?: string; ora: Date; occupata: boolean; errore?: string; azioni: AzioniCoda;
}) {
  const [aperta, setAperta] = useState<Apertura>(null);
  const [nota, setNota] = useState('');
  const { prima, dopo } = descriviProposta(p, riferimenti);
  const inAttesa = p.stato === 'in-attesa';
  const leggibile = p.problemi.length === 0;
  const chi = p.creataDa === utenteId ? 'te' : 'un altro Admin';
  const chiudi = () => { setAperta(null); setNota(''); };

  return (
    <li className="coda-scheda" data-tipo={p.tipo}>
      <div className="coda-testa">
        <span className="coda-tipo">{ETICHETTA_CAMBIO[p.tipo]}</span>
        <EtichettaProposta p={p} />
      </div>

      <BloccoLato etichetta="Prima" lato={prima} />
      <Freccia />
      <BloccoLato etichetta="Dopo" lato={dopo} />

      <div className="coda-fonte">
        <IconaFonte size={18} />
        <span className="coda-fonte-testo">
          {p.fonte ? `${ETICHETTA_TIPO_FONTE[p.fonte.tipo]} · ${p.fonte.nome}` : 'Fonte mancante'}
        </span>
        {p.fonte?.tipo === 'conferma-interna' && <span className="coda-conferma">Conferma interna</span>}
      </div>
      {p.fonte?.url && <span className="coda-indirizzo meta">{p.fonte.url}</span>}
      {p.fonte?.verificatoIl && <span className="coda-riga meta">Verificato il {dataEstesa(p.fonte.verificatoIl)}</span>}

      <div className="coda-meta meta">
        Creata da {chi} · {tempoFa(p.creataIl, ora)}
      </div>

      {inAttesa && !leggibile && (
        <p className="coda-avviso" role="note">
          {p.problemi.join(' ')} {p.contenuto === undefined ? 'Si può solo scartare.' : 'Non si può approvare finché non è sistemata.'}
        </p>
      )}

      {!inAttesa && (
        <div className="coda-esito">
          <span className="coda-esito-testo">
            {p.stato === 'approvata' ? 'Approvata' : 'Scartata'}{p.decisaIl ? ` il ${dataEstesa(p.decisaIl)}` : ''}
          </span>
          {p.nota && <span className="meta">Nota: {p.nota}</span>}
        </div>
      )}

      {errore && <p className="coda-errore" role="alert">{errore}</p>}

      {inAttesa && aperta === null && (
        <div className="coda-azioni">
          <button type="button" className="tasto-contorno tocco coda-tasto" disabled={occupata}
            onClick={() => setAperta('scarta')}>Scarta</button>
          {daVerificare(p) ? (
            <button type="button" className="coda-tasto coda-primario tocco" disabled={occupata || p.contenuto === undefined}
              onClick={() => setAperta('attendibilita')}>Conferma come…</button>
          ) : (
            <button type="button" className="coda-tasto coda-primario tocco" disabled={occupata || !leggibile}
              onClick={() => setAperta('approva')}>Approva</button>
          )}
        </div>
      )}

      {inAttesa && aperta === 'attendibilita' && (
        <div className="coda-conferma-come">
          <span className="meta">Quanto è sicura questa proposta?</span>
          <div className="segmenti" role="group" aria-label="Attendibilità">
            {ATTENDIBILITA_AMMESSE.map((a) => (
              <button key={a} type="button" disabled={occupata}
                onClick={() => { azioni.onConferma(p.id, a); chiudi(); }}>{ETICHETTA_ATTENDIBILITA[a]}</button>
            ))}
          </div>
          <button type="button" className="tasto-contorno tocco coda-tasto" onClick={chiudi}>Annulla</button>
        </div>
      )}

      {inAttesa && (aperta === 'approva' || aperta === 'scarta') && (
        <div className="coda-decisione">
          <label className="meta" htmlFor={`nota-${p.id}`}>Nota (facoltativa)</label>
          <input id={`nota-${p.id}`} className="coda-nota" type="text" autoComplete="off" value={nota}
            onChange={(e) => setNota(e.target.value)} />
          {aperta === 'approva' && <span className="meta">Approvando, il dato entra nell’app.</span>}
          <div className="coda-azioni">
            <button type="button" className="tasto-contorno tocco coda-tasto" disabled={occupata} onClick={chiudi}>Annulla</button>
            <button type="button" disabled={occupata}
              className={`coda-tasto tocco ${aperta === 'approva' ? 'coda-primario' : 'tasto-contorno'}`}
              onClick={() => {
                if (aperta === 'approva') azioni.onApprova(p.id, nota || undefined);
                else azioni.onScarta(p.id, nota || undefined);
                chiudi();
              }}>
              {aperta === 'approva' ? 'Approva' : 'Scarta la proposta'}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export function VistaCoda({ stato, ora = new Date(), onIndietro, onFiltro, onRiprova, onImporta, onAggiungi, ...azioni }: {
  stato: StatoVista;
  ora?: Date;
  onIndietro: () => void;
  onFiltro: (f: FiltroCoda) => void;
  onRiprova: () => void;
  /** «Importa da file»: la schermata è già solo per gli Admin. */
  onImporta?: () => void;
  /** «Aggiungi a mano», accanto all'import. */
  onAggiungi?: () => void;
} & AzioniCoda) {
  const { dati, filtro } = stato;
  const attesa = dati?.proposte.filter((p) => p.stato === 'in-attesa') ?? [];
  const decise = dati?.proposte.filter((p) => p.stato !== 'in-attesa') ?? [];
  const elenco = filtro === 'in-attesa' ? attesa : decise;

  return (
    <main className="schermata coda">
      <header className="testata">
        <button type="button" className="tasto-icona" aria-label="Indietro" onClick={onIndietro}><IconaIndietro /></button>
        <h1 className="titolo">Da approvare</h1>
      </header>

      {(onAggiungi || onImporta) && (
        <div className="coda-ingressi">
          {onAggiungi && <button type="button" className="tasto-contorno tocco" onClick={onAggiungi}>Aggiungi a mano</button>}
          {onImporta && <button type="button" className="tasto-contorno tocco" onClick={onImporta}>Importa da file</button>}
        </div>
      )}

      <div className="segmenti" role="group" aria-label="Filtro">
        <button type="button" aria-pressed={filtro === 'in-attesa'} onClick={() => onFiltro('in-attesa')}>
          In attesa{dati ? ` · ${attesa.length}` : ''}
        </button>
        <button type="button" aria-pressed={filtro === 'decise'} onClick={() => onFiltro('decise')}>
          Decise{dati ? ` · ${decise.length}` : ''}
        </button>
      </div>

      {stato.erroreLettura && (
        <div className="coda-errore-lettura" role="alert">
          <p>{stato.erroreLettura}</p>
          <button type="button" className="tasto-contorno tocco coda-tasto" onClick={onRiprova}>Riprova</button>
        </div>
      )}

      {!dati && stato.caricamento && <p className="meta coda-carico" aria-busy="true">Carico le proposte…</p>}

      {dati && elenco.length === 0 && (
        <div className="vuoto">
          <p>{filtro === 'in-attesa' ? 'Nessuna proposta in attesa.' : 'Nessuna proposta decisa.'}</p>
        </div>
      )}

      {dati && elenco.length > 0 && (
        <ul className="coda-elenco">
          {elenco.map((p) => (
            <SchedaProposta key={p.id} proposta={p} riferimenti={dati.riferimenti} utenteId={dati.utenteId} ora={ora}
              occupata={stato.occupate.has(p.id)} errore={stato.errori[p.id]} azioni={azioni} />
          ))}
        </ul>
      )}
    </main>
  );
}

/** Per chi non è Admin (o si apre la rotta a mano). */
export function VistaNonAbilitato({ onIndietro }: { onIndietro: () => void }) {
  return (
    <main className="schermata coda">
      <header className="testata">
        <button type="button" className="tasto-icona" aria-label="Indietro" onClick={onIndietro}><IconaIndietro /></button>
        <h1 className="titolo">{TESTO_NON_ABILITATO}</h1>
      </header>
      <div className="vuoto"><p>Solo gli Admin decidono sulle proposte.</p></div>
    </main>
  );
}
