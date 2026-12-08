// SEGNAPOSTO di F1 — questa schermata è di F2b (ramo demo2/f2b-scheda-club), che la riscrive.
// Nome del club e organigramma grezzo (tutte le righe, niente tab né "+N"), frecce nell'ordine di classifica.
import { useParams } from 'react-router-dom';
import { IconaAvanti, IconaIndietro } from '../components/Icone';
import { RigaPersona } from '../components/RigaPersona';
import { StatoVuoto } from '../components/StatoVuoto';
import { Stemma } from '../components/Stemma';
import { chiavi, datiPronti, useSchedaClub } from '../data/dati';
import { ETICHETTA_AREA } from '../domain/etichette';
import { tempoFa } from '../lib/date';
import { useSequenzaClub } from '../lib/listaScheda';
import { useIndietro, usePannello } from '../lib/navigazione';
import { fontiDellaRiga, righeDelPosto } from '../lib/righeOrganigramma';
import './SchedaClub.css';

export function SchedaClub() {
  const { id = '' } = useParams();
  const scheda = useSchedaClub(id);
  const seq = useSequenzaClub(id);
  const indietro = useIndietro();
  const { apri } = usePannello();

  const testata = (
    <header className="testata">
      <button className="tasto-icona" aria-label="Indietro" onClick={indietro}><IconaIndietro /></button>
    </header>
  );

  if (!scheda) {
    return (
      <main className="schermata">
        {testata}
        {datiPronti(chiavi.scheda(id)) && <StatoVuoto testo="Club non trovato." conTasto />}
      </main>
    );
  }

  return (
    <main className="schermata scheda-club">
      {testata}
      <div className="scheda-testa">
        <Stemma club={scheda.club} size={56} />
        <div className="info">
          <h1 className="titolo">{scheda.club.nome}</h1>
          <div className="meta">{scheda.etichetta} · {scheda.club.citta}</div>
          {scheda.classifica && <div className="meta">{scheda.classifica.posizione}° · {scheda.classifica.punti} punti</div>}
          {scheda.ultimaVerifica && <div className="meta">Aggiornato {tempoFa(scheda.ultimaVerifica)}</div>}
        </div>
      </div>

      {seq.totale > 1 && (
        <nav className="sfoglia" aria-label="Sfoglia i club">
          <button className="tasto-icona" aria-label="Club precedente" disabled={!seq.precedente} onClick={() => seq.precedente && seq.vaiA(seq.precedente)}>
            <IconaIndietro />
          </button>
          <span className="posizione">{seq.indice + 1} di {seq.totale}{seq.etichetta ? ` · ${seq.etichetta}` : ''}</span>
          <button className="tasto-icona" aria-label="Club successivo" disabled={!seq.successivo} onClick={() => seq.successivo && seq.vaiA(seq.successivo)}>
            <IconaAvanti />
          </button>
        </nav>
      )}

      {scheda.organigramma.map(({ area, posti }) => (
        <section key={area}>
          <h2 className="etichetta sezione">{ETICHETTA_AREA[area]}</h2>
          <div className="blocco">
            {posti.flatMap((posto) => righeDelPosto(posto).map((c, i) => (
              <RigaPersona key={`${posto.ruolo.id}-${i}`} ruolo={posto.etichetta} contenuto={c}
                onApri={() => apri({ tipo: 'fonte', rif: fontiDellaRiga(c) })} />
            )))}
          </div>
        </section>
      ))}
    </main>
  );
}
