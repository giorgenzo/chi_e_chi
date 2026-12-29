// Profilo persona (V2, fase F5c): chi è, dove è oggi (o dove è stato l'ultima volta), Storico,
// Carriera da calciatore, anteprima della Rete e "Confronta con…". Il disegno sta in profilo/VistaProfilo.tsx.
import { useState } from 'react';
import { useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { IconaIndietro } from '../components/Icone';
import { StatoVuoto } from '../components/StatoVuoto';
import { chiavi, datiPronti, useDati } from '../data/dati';
import { azzeraPosizione, ROTTE, useIndietro, usePannello, usePosizione } from '../lib/navigazione';
import { CorpoProfilo } from './profilo/VistaProfilo';
import './profilo/Profilo.css';

export function Profilo() {
  const { id = '' } = useParams();
  const chiave = chiavi.profilo(id);
  const p = useDati(chiave, (s) => s.profilo(id));
  const navigate = useNavigate();
  const indietroSchermata = useIndietro();
  const { aperto, apri, chiudi } = usePannello();

  // Una visita nuova parte dall'inizio; tornando indietro (da Rete, Confronto o un club) si ritrova il punto.
  const comeArrivo = useNavigationType();
  useState(() => { if (comeArrivo !== 'POP') azzeraPosizione(chiave); });
  usePosizione(chiave, !!p);

  return (
    <main className="schermata profilo">
      <header className="testata">
        {/* Un passo alla volta: prima chiude il pannello, poi torna alla schermata precedente. */}
        <button type="button" className="tasto-icona" aria-label="Indietro"
          onClick={() => (aperto ? chiudi() : indietroSchermata())}>
          <IconaIndietro />
        </button>
        {!p && <h1 className="titolo">Profilo</h1>}
      </header>
      {!p && datiPronti(chiave) && <StatoVuoto testo="Questa persona non è nei dati." conTasto />}
      {p && (
        <div className="entra">
          <CorpoProfilo
            p={p}
            onFonte={(rif) => apri({ tipo: 'fonte', rif })}
            onClub={(clubId) => navigate(ROTTE.club(clubId))}
            onPersona={(personaId) => navigate(ROTTE.persona(personaId))}
            onRete={() => navigate(ROTTE.rete(id))}
            onConfronta={() => navigate(ROTTE.confronto(id))}
          />
        </div>
      )}
    </main>
  );
}
