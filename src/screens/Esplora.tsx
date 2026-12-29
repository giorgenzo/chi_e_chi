// Esplora: selettori fissi in alto, ricordati sul telefono, e i club come card in ordine di classifica, con la zona.
// Prima riga «Italia» · «Europa». In Italia: Competizione ▸ Girone. In Europa: l'elenco dei campionati,
// poi i club del campionato aperto, con «‹ Campionati» per tornare (anche con il tasto Indietro).
// Se la classifica manca, i club in ordine alfabetico, senza posizione né punti.
// Tornando da una scheda: stessa posizione e stessi selettori; se nella scheda si è sfogliato
// fino a un altro club, la lista si sposta su quel club e lo evidenzia per un attimo.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Attribuzione } from '../components/Attribuzione';
import { StatoVuoto } from '../components/StatoVuoto';
import { Logo } from '../components/Stemma';
import { chiavi, datiPronti, useClassifica, useClubDelGirone, useCompetizioni, useDati, usePaesi } from '../data/dati';
import { etichettaCompetizione } from '../domain/etichette';
import type { Paese } from '../domain/types';
import { giornoMese } from '../lib/date';
import { chiaveListaDi, prendiClubSfogliato, provenienzaDaClassifica, useApriClub } from '../lib/listaScheda';
import { ROTTE, usePosizione } from '../lib/navigazione';
import { CardClub } from './esplora/CardClub';
import { ElencoCampionati, RitornoCampionati } from './esplora/ElencoEuropa';
import { chiaveCampionati, ID_ITALIA, leggiCampionati, paesiEsteri } from './esplora/europa';
import { statoLista } from './esplora/modello';
import { RigaSegmenti } from './esplora/RigaSegmenti';
import {
  campionatoAperto, competizioneScelta, conCampionato, conCompetizione, conGirone, conVoce, creaMemoriaScelta,
  gironeScelto, pulisciScelta, voceScelta, type Voce,
} from './esplora/scelta';
import { allineaAllaStoria, passiApri, passiElenco, passiLascia, type Passo, type StatoEsplora } from './esplora/storia';
import './Esplora.css';

/** La scelta dei selettori, sul telefono. */
const memoriaScelta = creaMemoriaScelta();

/** Quanto resta evidenziato il club su cui si è arrivati sfogliando, prima di sfumare (600ms, in CSS). */
const EVIDENZA_MS = 500;

export function Esplora() {
  const grezza = memoriaScelta.use();
  const scelta = useMemo(() => pulisciScelta(grezza), [grezza]);

  const paesi = usePaesi();
  const italia = paesi?.find((p) => p.id === ID_ITALIA);
  const esteri = paesi ? paesiEsteri(paesi) : [];
  const voce: Voce | undefined = paesi && (!italia ? 'europa' : esteri.length === 0 ? 'italia' : voceScelta(scelta));
  const campionati = useDati(esteri.length > 0 ? chiaveCampionati(esteri) : null, (s) => leggiCampionati(s, esteri));
  const aperto = voce === 'europa' && campionati ? campionatoAperto(scelta, campionati) : undefined;
  const elenco = voce === 'europa' && campionati && !aperto ? campionati : undefined;

  const competizioni = useCompetizioni(voce === 'italia' && italia ? italia.id : null);
  const competizione = voce === 'europa'
    ? aperto?.competizione
    : italia && competizioni ? competizioneScelta(scelta, italia.id, competizioni) : undefined;
  const girone = competizione && gironeScelto(scelta, competizione);
  const nonIncluso = !!girone && !girone.incluso;

  const idClassifica = competizione && !nonIncluso ? competizione.id : null;
  const classifica = useClassifica(idClassifica, girone?.id);
  const pronta = idClassifica !== null && datiPronti(chiavi.classifica(idClassifica, girone?.id));
  // I club si chiedono solo quando è certo che la classifica non c'è.
  const idClub = pronta && !classifica ? idClassifica : null;
  const club = useClubDelGirone(idClub, girone?.id);
  const stato = statoLista({
    competizione, girone, classifica, pronta, club,
    clubPronti: idClub !== null && datiPronti(chiavi.clubDelGirone(idClub, girone?.id)),
  });
  const chiaveLista = competizione ? chiaveListaDi(competizione.id, girone?.id) : '';

  // Posizione di scorrimento: si ripristina una volta, quando la prima lista è pronta
  // (tornando da una scheda è subito pronta, perché i dati sono già in memoria).
  const giaPronta = useRef(false);
  if (stato.tipo !== 'caricamento' || elenco) giaPronta.current = true;
  usePosizione('esplora', giaPronta.current);

  // Ritorno da una scheda sfogliata: porta in vista il club e lo evidenzia per un attimo.
  const lista = useRef<HTMLUListElement>(null);
  const selettori = useRef<HTMLDivElement>(null);
  const sfogliato = useRef<{ letto: boolean; id?: string; chiave?: string }>({ letto: false });
  const [evidenziato, setEvidenziato] = useState<string>();
  useLayoutEffect(() => {
    if (stato.tipo === 'caricamento') return;
    const s = sfogliato.current;
    if (!s.letto) {
      // Si legge una volta sola (prendiClubSfogliato lo dimentica).
      s.letto = true;
      s.chiave = chiaveLista;
      s.id = prendiClubSfogliato(chiaveLista);
      if (s.id) setEvidenziato(s.id);
    } else if (s.chiave !== chiaveLista) {
      s.id = undefined; // cambiata lista: non si insegue più il club
    }
    // Idempotente: se l'effetto si ripete dopo il ripristino della posizione (StrictMode), riporta in vista il club.
    const card = s.id ? lista.current?.querySelector<HTMLElement>(`[data-club="${CSS.escape(s.id)}"]`) : null;
    if (!card) return;
    const sopra = selettori.current?.getBoundingClientRect().bottom ?? 0;
    const r = card.getBoundingClientRect();
    if (r.top < sopra || r.bottom > window.innerHeight) card.scrollIntoView({ block: 'center' });
  }, [stato.tipo, chiaveLista]);
  useEffect(() => {
    if (!evidenziato) return;
    const t = window.setTimeout(() => setEvidenziato(undefined), EVIDENZA_MS);
    return () => window.clearTimeout(t);
  }, [evidenziato]);

  // Cambiando selettore la nuova lista parte dall'inizio, con i selettori ancora fissi in alto.
  const sentinella = useRef<HTMLDivElement>(null);
  const tornaInizioLista = () => {
    const s = sentinella.current;
    const f = selettori.current;
    if (!s || !f) return;
    const fisso = parseFloat(getComputedStyle(f).top) || 0;
    const inizio = s.getBoundingClientRect().top + window.scrollY - fisso;
    if (window.scrollY > inizio) window.scrollTo(0, Math.max(0, inizio));
  };
  const scegli = (f: (s: typeof scelta) => typeof scelta) => {
    tornaInizioLista();
    memoriaScelta.set(f(scelta));
  };

  // Cronologia di Europa: un campionato aperto sta sopra l'elenco (vedi esplora/storia.ts).
  const location = useLocation();
  const navigate = useNavigate();
  const nav = (location.state ?? {}) as StatoEsplora;
  const esegui = (passi: Passo[]) => {
    for (const p of passi) {
      if (p.tipo === 'indietro') navigate(-1);
      else navigate(ROTTE.esplora, { replace: p.tipo === 'sostituisci', state: p.stato });
    }
  };

  const scegliVoce = (v: Voce) => {
    const nuova = conVoce(scelta, v);
    scegli(() => nuova);
    if (v === 'italia') { esegui(passiLascia(nav)); return; }
    const c = campionati && campionatoAperto(nuova, campionati);
    if (c) esegui(passiApri(nav, c.competizione.id));
  };
  const apriCampionato = (id: string) => {
    scegli((s) => conCampionato(conVoce(s, 'europa'), id));
    esegui(passiApri(nav, id));
  };
  const tornaElenco = () => {
    scegli((s) => conCampionato(s, null));
    esegui(passiElenco(nav));
  };

  // Indietro, Avanti e ritorno da una scheda: la memoria segue la pagina della cronologia.
  const idAperto = aperto?.competizione.id;
  useLayoutEffect(() => {
    const allineata = allineaAllaStoria(pulisciScelta(memoriaScelta.get()), nav);
    if (!allineata) return;
    if ((idAperto ?? null) !== allineata.campionato) tornaInizioLista();
    memoriaScelta.set(allineata);
    // Conta solo il cambio di pagina nella cronologia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  // Campionato ritrovato dalla memoria (app riaperta): sotto non c'è l'elenco. Si mette al primo tocco,
  // dopo la guardia di `installaGuardiaIndietro` (senza un gesto il browser ignora la voce aggiunta).
  const manca = idAperto !== undefined && !nav.sopraElenco ? idAperto : undefined;
  useEffect(() => {
    if (manca === undefined) return;
    const metti = () => esegui(passiApri(nav, manca));
    const opzioni = { once: true, capture: true };
    window.addEventListener('pointerdown', metti, opzioni);
    return () => window.removeEventListener('pointerdown', metti, opzioni);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manca, location.key]);

  const apriClub = useApriClub();

  return (
    <main className="schermata esplora">
      <header className="testata">
        <Logo />
        <h1 className="sr-only">Esplora</h1>
      </header>
      {paesi?.map((p) => <PrecaricaCompetizioni key={p.id} paese={p} />)}

      <div ref={sentinella} />
      <div ref={selettori} className="esplora-selettori">
        {voce && (
          <RigaSegmenti nome="Italia o Europa"
            voci={[
              ...(italia ? [{ id: 'italia', testo: italia.nome }] : []),
              ...(esteri.length > 0 ? [{ id: 'europa', testo: 'Europa' }] : []),
            ]}
            scelto={voce} onScegli={(id) => scegliVoce(id as Voce)}
            onRitocca={(id) => { if (id === 'europa' && aperto) tornaElenco(); }} />
        )}
        {voce === 'italia' && italia && competizioni && competizioni.length > 0 && (
          <RigaSegmenti nome="Competizione" voci={competizioni.map((c) => ({ id: c.id, testo: c.nome }))}
            scelto={competizione?.id} onScegli={(id) => scegli((s) => conCompetizione(s, italia.id, id))} />
        )}
        {aperto && <RitornoCampionati campionato={aperto} onElenco={tornaElenco} />}
        {competizione && competizione.gironi.length > 0 && (
          <RigaSegmenti nome="Girone" titolo="Girone"
            voci={competizione.gironi.map((g) => ({ id: g.id, testo: g.id, etichetta: g.nome, attenuato: !g.incluso }))}
            scelto={girone?.id} onScegli={(id) => scegli((s) => conGirone(s, competizione.id, id))} />
        )}
      </div>

      {/* Area della lista alta almeno quanto lo schermo: cambiando selettore, mentre la nuova
          classifica arriva, la pagina non si accorcia e i selettori restano fissi in alto. */}
      <div className="esplora-contenuto">
        {elenco && <ElencoCampionati campionati={elenco} onApri={apriCampionato} />}
        {stato.tipo === 'classifica' && (
          <section className="esplora-classifica" aria-label={`Classifica ${stato.classifica.etichetta}`}>
            <p className="meta data-classifica">
              Classifica al {giornoMese(stato.classifica.attribuzione.dataVersione)}
              {stato.classifica.attribuzione.segnaposto && <span className="segnaposto"> (valori di prova)</span>}
            </p>
            <ul ref={lista} className="lista">
              {stato.card.map((c) => (
                <li key={c.club.id}>
                  <CardClub card={c} evidenziata={c.club.id === evidenziato}
                    onApri={() => apriClub(c.club.id, provenienzaDaClassifica(stato.classifica))} />
                </li>
              ))}
            </ul>
            <Attribuzione a={stato.classifica.attribuzione} />
          </section>
        )}
        {stato.tipo === 'senza-classifica' && competizione && (
          <section className="esplora-classifica" aria-label={`Club di ${etichettaCompetizione(competizione, girone)}`}>
            <p className="meta data-classifica">{stato.testo}</p>
            <ul ref={lista} className="lista">
              {stato.card.map((c) => (
                <li key={c.club.id}>
                  <CardClub card={c} evidenziata={c.club.id === evidenziato}
                    onApri={() => apriClub(c.club.id, {
                      sequenza: stato.card.map((x) => x.club.id),
                      etichetta: etichettaCompetizione(competizione, girone),
                      chiaveLista,
                    })} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {stato.tipo === 'non-incluso' && <StatoVuoto icona={<IconaGironeNonIncluso />} testo={stato.testo} />}
        {(stato.tipo === 'non-disponibile' || stato.tipo === 'vuota') && <StatoVuoto icona={<IconaClassifica />} testo={stato.testo} />}
      </div>
    </main>
  );
}

/** Legge in anticipo le competizioni di ogni paese: cambiando paese i selettori non saltano. */
function PrecaricaCompetizioni({ paese }: { paese: Paese }) {
  useCompetizioni(paese.id);
  return null;
}

/** Icone degli stati vuoti: stesso tratto delle icone condivise (components/Icone.tsx). */
function IconaClassifica() {
  return (
    <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <path d="M3.5 9h17M3.5 14.5h17M9 4v16" />
    </svg>
  );
}

function IconaGironeNonIncluso() {
  return (
    <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <path d="M3.5 9h17M4 19.5 20 4.5" />
    </svg>
  );
}
