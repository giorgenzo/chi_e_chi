// Il Confronto disegnato dai soli dati del servizio.
import { IconaPersone } from '../../components/Icone';
import { StatoVuoto } from '../../components/StatoVuoto';
import { nomeCompleto } from '../../domain/etichette';
import type { VoceStorico } from '../../domain/profilo';
import type { ComuneRete, Confronto } from '../../domain/rete';
import type { Persona } from '../../domain/types';
import { ROTTE } from '../../lib/navigazione';
import { nomiBrevi, nomiDelConfronto, raggruppaClubInComune, raggruppaComune, testoIncaricoRete } from './testi';
import { Tratto } from './Tratto';
import { VocePersona } from './VocePersona';

/** L'incarico con cui presentare una delle due persone (serve a distinguere gli omonimi). */
export interface Presentazione {
  incarico?: VoceStorico;
  oggi: boolean;
}

export function CorpoConfronto({ confronto, presentaA, presentaB }: {
  confronto: Confronto;
  presentaA?: Presentazione;
  presentaB?: Presentazione;
}) {
  const { a, b, inComune, conoscenze } = confronto;
  const [nomeA, nomeB] = nomiDelConfronto(a, b);
  const due = [[a, nomeA, presentaA], [b, nomeB, presentaB]] as const;
  const clubInComune = raggruppaClubInComune(inComune);
  // Se le due persone hanno lo stesso cognome, nelle frasi serve il nome intero (non si capirebbe chi è chi).
  const interi = nomiBrevi(a, b)[0] === nomeCompleto(a);

  return (
    <>
      <ul className="blocco rete-lista">
        {due.map(([persona, nome, p]) => (
          <VocePersona key={persona.id} a={ROTTE.persona(persona.id)} nome={nome}
            incarico={p && testoIncaricoRete(p.incarico, p.oggi)} attendibilita={p?.incarico?.attendibilita} />
        ))}
      </ul>

      {inComune.length === 0 && conoscenze.length === 0 ? (
        <StatoVuoto icona={<IconaPersone size={40} />}
          testo="Nessun punto in comune: nessun club e nessuna conoscenza in comune." />
      ) : (
        <>
          <h2 className="etichetta sezione rete-sezione">
            Club e stagioni in comune{clubInComune.length > 0 && ` · ${clubInComune.length}`}
          </h2>
          {clubInComune.length === 0 ? <p className="meta">Nessun club in comune</p> : (
            <ul className="blocco rete-lista">
              {clubInComune.map((c) => (
                <li key={c.chiave} className="rete-club">
                  <span className="rete-tratto-club">{c.club.nome} <span className="rete-stagioni">{c.stagioni}</span></span>
                  <span className="dettaglio"><span className="rete-chi">{nomeA}</span>: {c.a}</span>
                  <span className="dettaglio"><span className="rete-chi">{nomeB}</span>: {c.b}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="etichetta sezione rete-sezione">
            Conoscenze in comune{conoscenze.length > 0 && ` · ${conoscenze.length}`}
          </h2>
          {conoscenze.length === 0 ? <p className="meta">Nessuna conoscenza in comune</p> : (
            <ul className="blocco rete-lista">
              {conoscenze.map((k) => (
                <VocePersona key={k.persona.id} a={ROTTE.persona(k.persona.id)} nome={nomeCompleto(k.persona)}
                  incarico={k.incaricoOggi && testoIncaricoRete(k.incaricoOggi, true)}
                  attendibilita={k.incaricoOggi?.attendibilita}>
                  <Legame interi={interi} di={a} nome={nomeA} conoscenza={k.persona} comune={k.conA} />
                  <Legame interi={interi} di={b} nome={nomeB} conoscenza={k.persona} comune={k.conB} />
                </VocePersona>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/** Come la conoscenza è legata a una delle due persone: «Con Nome», poi un club per riga. */
function Legame({ interi, di, nome, conoscenza, comune }: { interi: boolean; di: Persona; nome: string; conoscenza: Persona; comune: ComuneRete[] }) {
  const [nomeMio, nomeSuo] = interi ? [nome, nomeCompleto(conoscenza)] : nomiBrevi(di, conoscenza, [nome, nomeCompleto(conoscenza)]);
  return (
    <span className="rete-legame">
      <span className="dettaglio rete-con">Con {nome}</span>
      {raggruppaComune(comune).map((c) => <Tratto key={c.chiave} voce={c} nomeMio={nomeMio} nomeSuo={nomeSuo} />)}
    </span>
  );
}
