// «Aggiungi a mano»: il disegno, un passo per volta. Riceve la bozza, il catalogo e l'esito dei controlli (bozza.ts)
// e dice «ho scelto questo», «avanti», «metti in coda».
import { useState, type FormEvent, type ReactNode } from 'react';
import { ETICHETTA_TIPO_FONTE } from '../coda/contenuto';
import { descriviProposta, type Lato } from '../coda/descrizione';
import { TIPI_FONTE, type AttendibilitaProposta, type Proposta, type PropostaNuova, type TipoProposta } from '../coda/tipi';
import { IconaIndietro } from '../components/Icone';
import { AREE, ETICHETTA_AREA, ETICHETTA_ATTENDIBILITA, ETICHETTA_CAMBIO } from '../domain/etichette';
import { TIPI_CAMBIO } from '../domain/novita';
import { dataEstesa } from '../lib/date';
import { QUALIFICHE } from '../importazione/riconoscimento';
import { inCarica, NOME_CONFERMA_INTERNA } from '../importazione/regole';
import { passiPer, valida, type Blocco, type Bozza, type Passo, type Valutazione } from './bozza';
import type { Catalogo, Scelta } from './catalogo';
import '../coda/coda.css';
import './manuale.css';

export interface AzioniAggiungi {
  onCambia(parziale: Partial<Bozza>): void;
  onTipo(tipo: TipoProposta): void;
  onAvanti(): void;
  onUscita(uscita: NonNullable<Blocco['uscita']>): void;
  onInvia(): void;
  onIndietro(): void;
}

const TITOLI: Record<Passo, string> = {
  tipo: 'Che cosa vuoi proporre', dove: 'Club e ruolo', persona: 'Persona', date: 'Date', fonte: 'Fonte', riepilogo: 'Riepilogo',
};

const SPIEGA_TIPO: Record<TipoProposta, string> = {
  'nuovo-incarico': 'Una persona prende un ruolo',
  uscita: 'Un titolare lascia il suo ruolo',
  'ruolo-vacante': 'Un ruolo è scoperto, con certezza',
  'cambio-ruolo': 'Un titolare passa a un altro ruolo nello stesso club',
};

const ATTENDIBILITA: [AttendibilitaProposta, string][] = [
  ['alta', ETICHETTA_ATTENDIBILITA.alta], ['media', ETICHETTA_ATTENDIBILITA.media],
  ['fonti-discordanti', ETICHETTA_ATTENDIBILITA['fonti-discordanti']], ['da-verificare', 'Da verificare'],
];

type PropsPasso = { bozza: Bozza; catalogo: Catalogo; v: Valutazione } & AzioniAggiungi;

function CampoTesto({ id, etichetta, valore, onValore, aiuto, ...input }: {
  id: string; etichetta: string; valore: string; onValore: (v: string) => void; aiuto?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'>) {
  return (
    <div className="manuale-campo">
      <label htmlFor={id}>{etichetta}</label>
      <input id={id} type="text" autoComplete="off" {...input} value={valore} onChange={(e) => onValore(e.target.value)} />
      {aiuto && <span className="meta">{aiuto}</span>}
    </div>
  );
}

function Menu({ id, etichetta, valore, onValore, children }: {
  id: string; etichetta: string; valore: string; onValore: (v: string) => void; children: ReactNode;
}) {
  return (
    <div className="manuale-campo">
      <label htmlFor={id}>{etichetta}</label>
      <select id={id} value={valore} onChange={(e) => onValore(e.target.value)}>{children}</select>
    </div>
  );
}

function Voce({ voce, scelta, onScegli }: { voce: Scelta; scelta?: boolean; onScegli: () => void }) {
  return (
    <li>
      <button type="button" className="manuale-voce tocco" aria-pressed={scelta} onClick={onScegli}>
        <span className="manuale-voce-nome">{voce.nome}</span>
        <span className="meta">{voce.dettaglio}</span>
      </button>
    </li>
  );
}

/** Scelta per nome: il campo di ricerca finché non si è scelto, poi la voce scelta con «Cambia». */
function Ricerca({ id, etichetta, scelta, cerca, onScegli, nessuno }: {
  id: string; etichetta: string; scelta?: Scelta; cerca: (testo: string) => Scelta[];
  onScegli: (id: string | undefined) => void; nessuno: string;
}) {
  const [testo, setTesto] = useState('');
  if (scelta) {
    return (
      <div className="manuale-campo">
        <span className="manuale-etichetta">{etichetta}</span>
        <div className="manuale-scelto">
          <span className="manuale-voce-nome">{scelta.nome}</span>
          <span className="meta">{scelta.dettaglio}</span>
          <button type="button" className="tasto-contorno tocco" onClick={() => { setTesto(''); onScegli(undefined); }}>
            Cambia
          </button>
        </div>
      </div>
    );
  }
  const trovati = cerca(testo);
  return (
    <>
      <CampoTesto id={id} etichetta={etichetta} valore={testo} onValore={setTesto} type="search" inputMode="search"
        enterKeyHint="search" placeholder="Scrivi il nome" />
      {trovati.length > 0 && (
        <ul className="manuale-elenco">{trovati.map((t) => <Voce key={t.id} voce={t} onScegli={() => onScegli(t.id)} />)}</ul>
      )}
      {testo.trim() !== '' && trovati.length === 0 && <p className="meta">{nessuno}</p>}
    </>
  );
}

function PassoDove({ bozza: b, catalogo: x, onCambia }: PropsPasso) {
  const conRuolo = b.tipo === 'nuovo-incarico' || b.tipo === 'ruolo-vacante';
  const ruoli = b.clubId ? x.ruoliDelClub(b.clubId) : [];
  const ruolo = b.ruoloId ? x.ruolo(b.ruoloId) : undefined;
  return (
    <>
      <Ricerca id="manuale-club" etichetta="Club" scelta={b.clubId ? x.club(b.clubId) : undefined} cerca={x.cercaClub}
        onScegli={(clubId) => onCambia({ clubId })} nessuno="Nessun club con questo nome." />
      {conRuolo && b.clubId && (
        <SceltaRuolo id="manuale-ruolo" etichetta="Ruolo" ruoli={ruoli} clubId={b.clubId} catalogo={x}
          valore={b.ruoloId ?? ''} onValore={(ruoloId) => onCambia({ ruoloId: ruoloId || undefined, qualifica: '' })} />
      )}
      {b.tipo === 'nuovo-incarico' && ruolo?.con_qualifica && (
        <Menu id="manuale-qualifica" etichetta="Squadra seguita (facoltativa)" valore={b.qualifica}
          onValore={(qualifica) => onCambia({ qualifica })}>
          <option value="">Non indicata</option>
          {QUALIFICHE.map((q) => <option key={q} value={q}>{q}</option>)}
        </Menu>
      )}
    </>
  );
}

function SceltaRuolo({ ruoli, clubId, catalogo, ...menu }: {
  id: string; etichetta: string; valore: string; onValore: (v: string) => void;
  ruoli: ReturnType<Catalogo['ruoliDelClub']>; clubId: string; catalogo: Catalogo;
}) {
  return (
    <Menu {...menu}>
      <option value="">Scegli il ruolo</option>
      {AREE.map((area) => (
        <optgroup key={area} label={ETICHETTA_AREA[area]}>
          {ruoli.filter((r) => r.area === area).map((r) => (
            <option key={r.id} value={r.id}>{catalogo.nomeRuolo(r.id, clubId)}</option>
          ))}
        </optgroup>
      ))}
    </Menu>
  );
}

/** Qualifica ufficiale, area e responsabile: tutti facoltativi. */
function CampiIncarico({ bozza: b, onCambia }: Pick<PropsPasso, 'bozza' | 'onCambia'>) {
  return (
    <>
      <CampoTesto id="manuale-dicitura" etichetta="Qualifica ufficiale (facoltativa)" valore={b.dicitura}
        onValore={(dicitura) => onCambia({ dicitura })} aiuto="Come la scrive il club, nella sua lingua." />
      <CampoTesto id="manuale-area" etichetta="Area geografica (facoltativa)" valore={b.area} autoCapitalize="words"
        onValore={(area) => onCambia({ area })} aiuto="Più aree separate da virgola: Italia, Spagna." />
      <CampoTesto id="manuale-responsabile" etichetta="Responsabile diretto (facoltativo)" valore={b.responsabile}
        autoCapitalize="words" onValore={(responsabile) => onCambia({ responsabile })} aiuto="Nome e cognome." />
    </>
  );
}

function PassoPersona({ bozza: b, catalogo: x, onCambia }: PropsPasso) {
  if (b.tipo === 'nuovo-incarico') {
    const scelta = b.personaId ? x.schedaPersona(b.personaId) : undefined;
    return (
      <>
        <div className="segmenti" role="group" aria-label="Persona">
          <button type="button" aria-pressed={!b.nuova} onClick={() => onCambia({ nuova: false })}>Già in app</button>
          <button type="button" aria-pressed={b.nuova} onClick={() => onCambia({ nuova: true })}>Persona nuova</button>
        </div>
        {b.nuova ? (
          <>
            <CampoTesto id="manuale-nome" etichetta="Nome" valore={b.nome} autoCapitalize="words"
              onValore={(nome) => onCambia({ nome })} />
            <CampoTesto id="manuale-cognome" etichetta="Cognome" valore={b.cognome} autoCapitalize="words"
              onValore={(cognome) => onCambia({ cognome })} />
            <CampoTesto id="manuale-nazionalita" etichetta="Nazionalità (facoltativa)" valore={b.nazionalita}
              autoCapitalize="words" onValore={(nazionalita) => onCambia({ nazionalita })}
              aiuto="Il nome del paese in italiano, o il codice a due lettere." />
          </>
        ) : (
          <Ricerca id="manuale-persona" etichetta="Cerca la persona" scelta={scelta} cerca={x.cercaPersone}
            onScegli={(personaId) => onCambia({ personaId })} nessuno="Nessuno con questo nome: passa a «Persona nuova»." />
        )}
        <CampiIncarico bozza={b} onCambia={onCambia} />
      </>
    );
  }

  const titolari = b.clubId ? x.titolari(b.clubId) : [];
  const suo = titolari.find((t) => t.id === b.incaricoId);
  return (
    <>
      {titolari.length === 0 && <p className="meta">In questo club non ci sono titolari in app.</p>}
      {titolari.length > 0 && (
        <>
          <span className="manuale-etichetta">{b.tipo === 'uscita' ? 'Chi lascia' : 'Chi cambia ruolo'}</span>
          <ul className="manuale-elenco">
            {titolari.map((t) => (
              <Voce key={t.id} voce={t} scelta={t.id === b.incaricoId}
                onScegli={() => onCambia({ incaricoId: t.id, ...(t.id === b.incaricoId ? {} : { ruoloId: undefined }) })} />
            ))}
          </ul>
        </>
      )}
      {b.tipo === 'cambio-ruolo' && suo && b.clubId && (
        <SceltaRuolo id="manuale-ruolo-nuovo" etichetta="Ruolo nuovo" clubId={b.clubId} catalogo={x}
          ruoli={x.ruoliDelClub(b.clubId).filter((r) => r.id !== suo.incarico.ruolo_id)}
          valore={b.ruoloId ?? ''} onValore={(ruoloId) => onCambia({ ruoloId: ruoloId || undefined })} />
      )}
      {b.tipo === 'cambio-ruolo' && suo && <CampiIncarico bozza={b} onCambia={onCambia} />}
    </>
  );
}

const DATA: Record<TipoProposta, { etichetta: string; senza: string }> = {
  'nuovo-incarico': {
    etichetta: 'In carica dal (facoltativa)',
    senza: 'Senza data resta vuota: l’incarico parte dalla stagione in corso.',
  },
  uscita: { etichetta: 'Ha lasciato il', senza: 'Senza la data di fine l’uscita non si può proporre.' },
  'ruolo-vacante': { etichetta: 'Vacante dal (facoltativa)', senza: 'Senza data resta vuota.' },
  'cambio-ruolo': { etichetta: 'Nel ruolo nuovo dal', senza: 'Senza data resta vuota: non se ne inventa una.' },
};

function PassoDate({ bozza: b, onCambia }: PropsPasso) {
  const testi = DATA[b.tipo!];
  return (
    <>
      <div className="manuale-campo">
        <label htmlFor="manuale-data">{testi.etichetta}</label>
        <input id="manuale-data" type="date" value={b.data} onChange={(e) => onCambia({ data: e.target.value })} />
        {b.data
          ? <button type="button" className="manuale-togli tocco" onClick={() => onCambia({ data: '' })}>Togli la data</button>
          : <span className="meta">{testi.senza}</span>}
      </div>
      {b.tipo === 'ruolo-vacante' && (
        <CampoTesto id="manuale-nota" etichetta="Nota (facoltativa)" valore={b.nota} autoCapitalize="sentences"
          onValore={(nota) => onCambia({ nota })} />
      )}
    </>
  );
}

function PassoFonte({ bozza: b, onCambia }: PropsPasso) {
  const interna = b.fonteTipo === 'conferma-interna';
  return (
    <>
      <span className="manuale-etichetta">Tipo di fonte</span>
      <div className="manuale-scelte" role="group" aria-label="Tipo di fonte">
        {TIPI_FONTE.map((t) => (
          <button key={t} type="button" className="tocco" aria-pressed={b.fonteTipo === t}
            onClick={() => onCambia({ fonteTipo: t })}>{ETICHETTA_TIPO_FONTE[t]}</button>
        ))}
      </div>
      {interna && <p className="meta">Per ciò che il team sa e non ha un link pubblico.</p>}
      <CampoTesto id="manuale-fonte-url" etichetta={interna ? 'Indirizzo (facoltativo)' : 'Indirizzo'} valore={b.fonteUrl}
        type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://"
        onValore={(fonteUrl) => onCambia({ fonteUrl })} />
      <CampoTesto id="manuale-fonte-nome" etichetta="Nome della fonte" valore={b.fonteNome}
        onValore={(fonteNome) => onCambia({ fonteNome })}
        aiuto={interna ? `Se lo lasci vuoto: «${NOME_CONFERMA_INTERNA}».` : 'Se lo lasci vuoto uso il nome del sito.'} />
      <span className="manuale-etichetta">Attendibilità</span>
      <div className="manuale-scelte" role="group" aria-label="Attendibilità">
        {ATTENDIBILITA.map(([a, nome]) => (
          <button key={a} type="button" className="tocco" aria-pressed={b.attendibilita === a}
            onClick={() => onCambia({ attendibilita: a })}>{nome}</button>
        ))}
      </div>
      <div className="manuale-campo">
        <label htmlFor="manuale-verificato">Data di verifica</label>
        <input id="manuale-verificato" type="date" value={b.verificatoIl}
          onChange={(e) => onCambia({ verificatoIl: e.target.value })} />
        <span className="meta">Il giorno in cui hai controllato la fonte.</span>
      </div>
    </>
  );
}

function BloccoLato({ etichetta, lato }: { etichetta: string; lato: Lato }) {
  return (
    <div className="coda-lato">
      <span className="etichetta">{etichetta}</span>
      <span className="coda-principale">{lato.principale}</span>
      {lato.righe.map((riga, i) => <span key={i} className="coda-riga meta">{riga}</span>)}
    </div>
  );
}

/** «Prima → dopo» come lo mostrerà la coda, più la fonte e ciò che resta vuoto. */
function Riepilogo({ bozza: b, catalogo: x, v, proposta }: PropsPasso & { proposta: PropostaNuova }) {
  const { contenuto, fonte, attendibilita } = proposta;
  const finta: Proposta = {
    id: '', tipo: contenuto.tipo, stato: 'in-attesa', contenuto, problemi: [], creataDa: '', creataIl: '',
  };
  let { prima, dopo } = descriviProposta(finta, x.riferimenti(b.clubId!));
  const avvisi = v.passi.flatMap((p) => v.esiti[p].avvisi);

  if (contenuto.tipo === 'nuovo-incarico') {
    const { clubId, ruoloId } = contenuto.dopo;
    const oggi = inCarica(x.incarichi(clubId, ruoloId), x.stagione);
    // In un ruolo con più persone «Nessun titolare» sarebbe falso.
    if (oggi.length > 0) prima = { ...prima, principale: oggi.map(x.nomeDi).join(', ') };
    else if (x.vacante(clubId, ruoloId)) prima = { ...prima, principale: 'Ruolo vacante' };
  }
  const senzaData =
    contenuto.tipo === 'nuovo-incarico' || contenuto.tipo === 'cambio-ruolo' ? (contenuto.dopo.inizio ? '' : 'Data di inizio non indicata')
      : contenuto.tipo === 'ruolo-vacante' && !contenuto.dopo.dal ? 'Data non indicata' : '';

  return (
    <div className="coda-scheda">
      <span className="coda-tipo">{ETICHETTA_CAMBIO[contenuto.tipo]}</span>
      <BloccoLato etichetta="Prima" lato={prima} />
      <BloccoLato etichetta="Dopo" lato={senzaData ? { ...dopo, righe: [...dopo.righe, senzaData] } : dopo} />
      <div className="coda-lato manuale-fonte">
        <span className="etichetta">Fonte</span>
        <span className="coda-principale">{ETICHETTA_TIPO_FONTE[fonte.tipo]} · {fonte.nome}</span>
        {fonte.url && <span className="coda-riga meta">{fonte.url}</span>}
        {fonte.verificatoIl && <span className="coda-riga meta">Verificato il {dataEstesa(fonte.verificatoIl)}</span>}
        <span className="coda-riga meta">Attendibilità: {ATTENDIBILITA.find(([a]) => a === attendibilita)![1]}</span>
      </div>
      {avvisi.map((a) => <p key={a} className="coda-avviso">{a}</p>)}
    </div>
  );
}

const PASSI: Record<Exclude<Passo, 'tipo' | 'riepilogo'>, (p: PropsPasso) => ReactNode> = {
  dove: PassoDove, persona: PassoPersona, date: PassoDate, fonte: PassoFonte,
};

export function VistaAggiungi({ bozza, catalogo, v, passo, invio, errore, ...azioni }: {
  bozza: Bozza; catalogo: Catalogo; v: Valutazione; passo: number; invio?: boolean; errore?: string;
} & AzioniAggiungi) {
  const passi = passiPer(bozza.tipo);
  const nome = passi[passo];
  const esito = v.esiti[nome];
  const props: PropsPasso = { bozza, catalogo, v, ...azioni };
  const Corpo = nome === 'tipo' || nome === 'riepilogo' ? undefined : PASSI[nome];
  const avanti = (e: FormEvent) => {
    e.preventDefault();
    if (nome === 'riepilogo') azioni.onInvia();
    else if (nome !== 'tipo' && valida(v, nome)) azioni.onAvanti();
  };

  return (
    <main className="schermata manuale">
      <Testata onIndietro={azioni.onIndietro} />
      <p className="meta">Passo {passo + 1} di {passi.length}</p>
      <h2 className="manuale-titolo">{TITOLI[nome]}</h2>
      {errore && <p className="manuale-errore" role="alert">{errore}</p>}

      {nome === 'tipo' ? (
        <ul className="manuale-elenco">
          {TIPI_CAMBIO.map((t) => (
            <Voce key={t} voce={{ id: t, nome: ETICHETTA_CAMBIO[t], dettaglio: SPIEGA_TIPO[t] }} scelta={bozza.tipo === t}
              onScegli={() => azioni.onTipo(t)} />
          ))}
        </ul>
      ) : (
        <form className="manuale-passo" onSubmit={avanti} noValidate>
          {Corpo && <Corpo key={nome} {...props} />}
          {nome === 'riepilogo' && v.proposta && <Riepilogo {...props} proposta={v.proposta} />}

          {Corpo && esito.avvisi.map((a) => <p key={a} className="coda-avviso">{a}</p>)}
          {esito.blocchi.map((b) => (
            <div key={b.testo} className="manuale-blocco" role="alert">
              <p>{b.testo}</p>
              {b.uscita && (
                <button type="button" className="tasto-contorno tocco coda-tasto" onClick={() => azioni.onUscita(b.uscita!)}>
                  {b.uscita.nome ? `Proponi l’uscita di ${b.uscita.nome}` : 'Proponi un’uscita'}
                </button>
              )}
            </div>
          ))}
          {esito.manca.length > 0 && <p className="meta">Per andare avanti manca: {esito.manca.join(', ')}.</p>}

          <button type="submit" className="coda-tasto coda-primario tocco manuale-avanti"
            disabled={invio || !valida(v, nome)}>
            {nome !== 'riepilogo' ? 'Avanti' : invio ? 'Scrivo in coda…' : 'Metti in coda'}
          </button>
        </form>
      )}
    </main>
  );
}

function Testata({ onIndietro }: { onIndietro: () => void }) {
  return (
    <header className="testata">
      <button type="button" className="tasto-icona" aria-label="Indietro" onClick={onIndietro}><IconaIndietro /></button>
      <h1 className="titolo">Aggiungi a mano</h1>
    </header>
  );
}

/** Catalogo non ancora arrivato (o non arrivato). */
export function VistaAttesa({ errore, onRiprova, onIndietro }: { errore?: string; onRiprova: () => void; onIndietro: () => void }) {
  return (
    <main className="schermata manuale">
      <Testata onIndietro={onIndietro} />
      {errore ? (
        <>
          <p className="manuale-errore" role="alert">{errore}</p>
          <button type="button" className="tasto-contorno tocco coda-tasto" onClick={onRiprova}>Riprova</button>
        </>
      ) : <p className="meta manuale-attesa" aria-busy="true" role="status">Carico club e persone…</p>}
    </main>
  );
}

export function VistaFatto({ onCoda, onAltra, onIndietro }: { onCoda: () => void; onAltra: () => void; onIndietro: () => void }) {
  return (
    <main className="schermata manuale">
      <Testata onIndietro={onIndietro} />
      <p className="manuale-fatto" role="status">Proposta in coda</p>
      <p className="meta manuale-attesa-breve">Nell’app non cambia niente finché non la approvi.</p>
      <div className="coda-azioni manuale-fine">
        <button type="button" className="tasto-contorno tocco coda-tasto" onClick={onAltra}>Aggiungine un’altra</button>
        <button type="button" className="coda-tasto coda-primario tocco" onClick={onCoda}>Vai alla coda</button>
      </div>
    </main>
  );
}
