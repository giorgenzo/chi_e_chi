// Scheda club (V1, fase F2b): intestazione, frecce ‹ › e swipe nell'ordine di classifica,
// tab Prima squadra | Settore giovanile, i ruoli con un nome o Vacanti, indicatore delle persone in più,
// pannello Fonte e, toccando un nome, il Profilo persona.
// Le parti disegnate dai soli dati stanno in scheda/VistaScheda.tsx, la logica in scheda/logica.ts.
import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Foglio } from '../components/Foglio';
import { IconaIndietro } from '../components/Icone';
import { StatoVuoto } from '../components/StatoVuoto';
import type { RiferimentoFonte } from '../data/DataService';
import { chiavi, datiPronti, useSchedaClub } from '../data/dati';
import { ETICHETTA_AREA } from '../domain/etichette';
import { postiDellaRiga, type PostoOrganigramma } from '../domain/organigramma';
import type { Area } from '../domain/types';
import { useSequenzaClub } from '../lib/listaScheda';
import { ROTTE, useIndietro, usePannello, useStatoNav, type StatoNav } from '../lib/navigazione';
import { useSwipe } from '../lib/swipe';
import { leggi, scrivi } from '../store/archivio';
import { pannelloElenco, passoIndietro, postoDelPannello, tabAttiva } from './scheda/logica';
import { CorpoScheda, ElencoPersone } from './scheda/VistaScheda';
import './SchedaClub.css';

/** Il suggerimento dello swipe si vede una volta sola, poi mai più (ricordato sul telefono). */
const CHIAVE_ACCENNO = 'scheda:accenno-swipe-visto';
/** Se il telefono non lascia salvare (navigazione privata), almeno non si ripete finché l'app è aperta. */
let accennoFatto = false;

type Verso = 'destra' | 'sinistra';

export function SchedaClub() {
  const { id = '' } = useParams();
  const scheda = useSchedaClub(id);
  const seq = useSequenzaClub(id);
  // I club vicini si leggono in anticipo: sfogliando, la scheda è subito pronta.
  useSchedaClub(seq.precedente ?? null);
  useSchedaClub(seq.successivo ?? null);

  const indietroSchermata = useIndietro();
  const { aperto, apri, chiudi } = usePannello();
  const stato = useStatoNav();
  const navigate = useNavigate();
  const location = useLocation();

  /** Da che lato entra la scheda dopo aver sfogliato (assente: ingresso normale da Esplora). */
  const [entrata, setEntrata] = useState<{ id: string; verso: Verso } | null>(null);
  const [accenno, setAccenno] = useState<string | null>(null);

  const vai = (altro: string | undefined, verso: Verso) => {
    if (!altro) return;
    setEntrata({ id: altro, verso });
    seq.vaiA(altro);
  };
  const precedente = () => vai(seq.precedente, 'sinistra');
  const successivo = () => vai(seq.successivo, 'destra');

  const swipe = useSwipe({
    puoAvanti: !!seq.successivo,
    puoIndietro: !!seq.precedente,
    onAvanti: successivo,
    onIndietro: precedente,
  });

  // Ogni club si apre dall'inizio della pagina.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [id]);

  // La prima volta che si può sfogliare, la scheda accenna uno scivolamento laterale.
  const puoSfogliare = !!scheda && seq.totale > 1;
  useEffect(() => {
    if (!puoSfogliare || accennoFatto) return;
    accennoFatto = true;
    if (leggi<boolean>(CHIAVE_ACCENNO)) return;
    scrivi(CHIAVE_ACCENNO, true);
    setAccenno(id);
  }, [puoSfogliare, id]);

  /** Freccia ‹ dell'app, un passo alla volta: prima chiude il pannello, poi torna a Esplora. */
  const indietro = () => (passoIndietro(aperto) === 'chiudi-pannello' ? chiudi() : indietroSchermata());

  /** Le tab non entrano nella cronologia: Indietro non torna alla tab di prima. */
  const cambiaTab = (tab: Area) => {
    navigate(location.pathname + location.search, { replace: true, state: { ...stato, tab } satisfies StatoNav });
  };
  const apriFonte = (rif: RiferimentoFonte[]) => { if (rif.length > 0) apri({ tipo: 'fonte', rif }); };
  const apriProfilo = (personaId: string) => navigate(ROTTE.persona(personaId));
  const apriElenco = (posto: PostoOrganigramma) => apri(pannelloElenco(id, posto.ruolo.id));

  const testata = (
    <header className="testata">
      <button type="button" className="tasto-icona" aria-label="Indietro" onClick={indietro}><IconaIndietro /></button>
    </header>
  );

  if (!scheda) {
    return (
      <main className="schermata scheda-club">
        {testata}
        {datiPronti(chiavi.scheda(id)) && <StatoVuoto testo="Questo club non è nei dati." conTasto />}
      </main>
    );
  }

  const elenco = postoDelPannello(scheda, aperto);
  const animazione = entrata?.id === id ? `entra-da-${entrata.verso}` : 'entra';

  return (
    <main className="schermata scheda-club">
      {testata}
      <CorpoScheda
        key={id}
        scheda={scheda}
        sfoglia={seq}
        tab={tabAttiva(stato.tab, scheda)}
        onTab={cambiaTab}
        onPrecedente={precedente}
        onSuccessivo={successivo}
        onFonte={apriFonte}
        onProfilo={apriProfilo}
        onElenco={apriElenco}
        className={animazione}
        style={swipe.stile}
        gestori={swipe.gestori}
        accenno={accenno === id}
      />
      {/* Fuori dall'area dello swipe: i tocchi nel pannello non devono sfogliare i club. */}
      {elenco && (
        <Foglio titolo={elenco.posto.etichetta} onChiudi={chiudi}
          sottotitolo={`${ETICHETTA_AREA[elenco.area]} · ${scheda.club.nome} · ${persone(elenco.posto)}`}>
          <ElencoPersone posto={elenco.posto} onFonte={apriFonte} onProfilo={apriProfilo} />
        </Foglio>
      )}
    </main>
  );
}

function persone(posto: PostoOrganigramma): string {
  const n = postiDellaRiga(posto).reduce((somma, p) => somma + (p.stato.tipo === 'nome' ? p.stato.voci.length : 0), 0);
  return n === 1 ? '1 persona' : `${n} persone`;
}
