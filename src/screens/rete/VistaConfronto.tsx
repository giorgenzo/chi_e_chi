// Il Confronto disegnato dai soli dati del servizio.
import { IconaPersone } from '../../components/Icone';
import { StatoVuoto } from '../../components/StatoVuoto';
import { nomeCompleto } from '../../domain/etichette';
import type { VoceStorico } from '../../domain/profilo';
import type { ComuneRete, Confronto } from '../../domain/rete';
import { ROTTE } from '../../lib/navigazione';
import { nomiDelConfronto, raggruppaClubInComune, raggruppaComune, testoIncaricoRete } from './testi';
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

  return (
    <>
      <ul className="blocco rete-lista">
        {due.map(([persona, nome, p]) => (
          <VocePersona key={persona.id} a={ROTTE.persona(persona.id)} nome={nome}
            incarico={p && testoIncaricoRete(p.incarico, p.oggi)} attendibilita={p?.incarico?.attendibilita} />
        ))}
      </ul>

      {inComune.length === 0 && conoscenze.length === 0 ? (
        <StatoVuoto icona={<IconaPersone size={40} />} testo="Nessun club in comune e nessuna conoscenza in comune" />
      ) : (
        <>
          <h2 className="etichetta sezione">Club e stagioni in comune</h2>
          {inComune.length === 0 ? <p className="meta">Nessun club in comune</p> : (
            <ul className="blocco rete-lista">
              {raggruppaClubInComune(inComune).map((c) => (
                <li key={c.chiave} className="rete-club">
                  <span className="nome">{c.club.nome} <span className="rete-stagioni">{c.stagioni}</span></span>
                  <span className="dettaglio">{nomeA}: {c.a}</span>
                  <span className="dettaglio">{nomeB}: {c.b}</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="etichetta sezione">
            Conoscenze in comune{conoscenze.length > 0 && ` · ${conoscenze.length}`}
          </h2>
          {conoscenze.length === 0 ? <p className="meta">Nessuna conoscenza in comune</p> : (
            <ul className="blocco rete-lista">
              {conoscenze.map((k) => (
                <VocePersona key={k.persona.id} a={ROTTE.persona(k.persona.id)} nome={nomeCompleto(k.persona)}
                  incarico={k.incaricoOggi && testoIncaricoRete(k.incaricoOggi, true)}
                  attendibilita={k.incaricoOggi?.attendibilita}>
                  <Legame con={nomeA} comune={k.conA} />
                  <Legame con={nomeB} comune={k.conB} />
                </VocePersona>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/** Come la conoscenza è legata a una delle due persone. */
function Legame({ con, comune }: { con: string; comune: ComuneRete[] }) {
  return (
    <span className="rete-legame">
      <span className="dettaglio rete-con">Con {con}</span>
      {raggruppaComune(comune).map((c) => (
        <span key={c.chiave} className="dettaglio">{c.club.nome} {c.stagioni} · {c.come}</span>
      ))}
    </span>
  );
}
