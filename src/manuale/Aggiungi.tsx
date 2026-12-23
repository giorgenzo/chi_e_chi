// La schermata «Aggiungi a mano» (rotta /aggiungi): solo per gli Admin. Un Collaboratore che apre l'indirizzo a mano
// vede «Non hai accesso» e non si legge niente.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useCoda } from '../coda/contesto';
import { ROTTA_DA_APPROVARE } from '../coda/DaApprovare';
import type { StatoCoda } from '../coda/StatoCoda';
import { VistaNonAbilitato } from '../coda/VistaCoda';
import { useIndietro } from '../lib/navigazione';
import { passiPer, primoIncompleto, valuta } from './bozza';
import { ROTTA_AGGIUNGI, type StatoAggiungi } from './rotta';
import { StatoManuale } from './StatoManuale';
import { VistaAggiungi, VistaAttesa, VistaFatto } from './VistaAggiungi';

export function Aggiungi() {
  const c = useCoda();
  const indietro = useIndietro();

  if (!c) return <Navigate to="/" replace />;
  // Finché non si sa il ruolo non si mostra niente.
  if (c.stato.ruolo === undefined) return <main className="schermata" aria-busy="true" />;
  if (c.stato.ruolo !== 'admin') return <VistaNonAbilitato onIndietro={indietro} />;
  return <SchermataAggiungi coda={c.coda} onIndietro={indietro} />;
}

function SchermataAggiungi({ coda, onIndietro }: { coda: StatoCoda; onIndietro: () => void }) {
  const [modulo] = useState(() => new StatoManuale(coda.servizio, () => { void coda.dopoImport(); }));
  const stato = useSyncExternalStore(modulo.iscrivi, modulo.leggi, modulo.leggi);
  const navigate = useNavigate();
  const storia = (useLocation().state as StatoAggiungi | null) ?? {};
  const n = storia.n ?? 0;

  useEffect(() => { void modulo.carica(); }, [modulo]);

  const { bozza, catalogo, fase } = stato;
  const v = catalogo && valuta(bozza, catalogo);
  // Oltre il primo passo da sistemare non si va (anche dopo un ricaricamento, a bozza vuota).
  const passo = v ? Math.min(storia.passo ?? 0, primoIncompleto(bozza, v)) : 0;

  useEffect(() => { window.scrollTo(0, 0); }, [passo, fase]);

  // Proposta entrata: si torna alla prima pagina del modulo, così «Indietro» non ripassa dai passi.
  useEffect(() => {
    if (fase === 'fatto' && n > 0) navigate(-n);
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  const vaiA = (nuovo: number) =>
    navigate(ROTTA_AGGIUNGI, { state: { ...storia, passo: nuovo, n: n + 1 } satisfies StatoAggiungi });
  const indietro = () => { if (n > 0) navigate(-1); else onIndietro(); };
  const allaCoda = () => {
    if (storia.daCoda && n === 0) onIndietro();
    else navigate(ROTTA_DA_APPROVARE, { replace: true });
  };

  if (fase === 'fatto') {
    return <VistaFatto onIndietro={allaCoda} onCoda={allaCoda} onAltra={() => { void modulo.ricomincia(); }} />;
  }
  if (!catalogo || !v) {
    return <VistaAttesa errore={stato.erroreLettura} onIndietro={indietro} onRiprova={() => { void modulo.carica(); }} />;
  }
  return (
    <VistaAggiungi bozza={bozza} catalogo={catalogo} v={v} passo={passo} invio={fase === 'invio'} errore={stato.erroreInvio}
      onIndietro={indietro}
      onCambia={(parziale) => modulo.cambia(parziale)}
      onTipo={(tipo) => { modulo.cambia({ tipo }); vaiA(1); }}
      onAvanti={() => vaiA(passo + 1)}
      onUscita={({ clubId, incaricoId }) => {
        modulo.preparaUscita(clubId, incaricoId);
        vaiA(passiPer('uscita').indexOf(incaricoId ? 'date' : 'persona'));
      }}
      onInvia={() => { void modulo.invia(); }} />
  );
}
