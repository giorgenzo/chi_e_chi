// Confronto (V2, fase F5d): prima la scelta della seconda persona, poi ciò che le due hanno in comune.
// Le parti disegnate dai soli dati stanno in rete/VistaScelta.tsx e rete/VistaConfronto.tsx.
import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { StatoVuoto } from '../components/StatoVuoto';
import type { PersonaTrovata, ProfiloPersona } from '../data/DataService';
import { datiPronti, useDataService, useDati } from '../data/dati';
import { nomeCompleto } from '../domain/etichette';
import { usePosizione } from '../lib/navigazione';
import { memoria } from '../store/archivio';
import { Testata } from './rete/Testata';
import { CorpoConfronto, type Presentazione } from './rete/VistaConfronto';
import { RisultatiScelta } from './rete/VistaScelta';
import './rete/rete.css';

export function Confronto() {
  const { id = '', altra } = useParams();
  return (
    <main className="schermata">
      <Testata titolo="Confronto" />
      {altra ? <DuePersone aId={id} bId={altra} /> : <SceltaPersona key={id} id={id} />}
    </main>
  );
}

const chiaveProfilo = (id: string) => `f5d:profilo:${id}`;

const presenta = (p: ProfiloPersona | undefined): Presentazione | undefined =>
  p && { incarico: p.attuale ?? p.ultimo, oggi: !!p.attuale };

/** Il campo che trova solo persone, per nome e cognome. */
function SceltaPersona({ id }: { id: string }) {
  const servizio = useDataService();
  const profilo = useDati(chiaveProfilo(id), (s) => s.profilo(id));
  // Il testo scritto si ritrova tornando indietro dal confronto.
  const chiaveTesto = `scelta:${id}:${useLocation().key}`;
  const [testo, setTesto] = useState(() => (memoria.get(chiaveTesto) as string | undefined) ?? '');
  const [trovate, setTrovate] = useState<PersonaTrovata[]>();

  usePosizione(chiaveTesto, !!trovate);

  useEffect(() => {
    let vivo = true;
    servizio.cercaPersone(testo, { escludi: id }).then((r) => { if (vivo) setTrovate(r); });
    return () => { vivo = false; };
  }, [servizio, testo, id]);

  if (!profilo && datiPronti(chiaveProfilo(id))) return <StatoVuoto testo="Persona non trovata." conTasto />;

  const scrivi = (v: string) => { memoria.set(chiaveTesto, v); setTesto(v); };

  return (
    <>
      {profilo && <p className="meta">Con chi confrontare {nomeCompleto(profilo.persona)}?</p>}
      <input type="search" className="rete-campo" value={testo} onChange={(e) => scrivi(e.target.value)}
        aria-label="Nome e cognome della persona" placeholder="Nome e cognome" autoComplete="off" autoFocus />
      {testo.trim() && trovate && <RisultatiScelta daId={id} trovate={trovate} />}
    </>
  );
}

function DuePersone({ aId, bId }: { aId: string; bId: string }) {
  const chiave = `f5d:confronto:${aId}:${bId}`;
  const confronto = useDati(chiave, (s) => s.confronto(aId, bId));
  const a = useDati(chiaveProfilo(aId), (s) => s.profilo(aId));
  const b = useDati(chiaveProfilo(bId), (s) => s.profilo(bId));
  const { key } = useLocation();
  usePosizione(`confronto:${aId}:${bId}:${key}`, !!confronto);

  if (!confronto) {
    return datiPronti(chiave) ? <StatoVuoto testo="Per il confronto servono due persone diverse presenti nei dati." conTasto /> : null;
  }
  return <CorpoConfronto confronto={confronto} presentaA={presenta(a)} presentaB={presenta(b)} />;
}
