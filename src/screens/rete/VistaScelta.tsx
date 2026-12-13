// I risultati della scelta della persona: solo persone. Non è la Cerca.
import { StatoVuoto } from '../../components/StatoVuoto';
import type { PersonaTrovata } from '../../data/DataService';
import { nomeCompleto } from '../../domain/etichette';
import { ROTTE } from '../../lib/navigazione';
import { testoIncaricoRete } from './testi';
import { VocePersona } from './VocePersona';

export function RisultatiScelta({ daId, trovate }: { daId: string; trovate: PersonaTrovata[] }) {
  if (trovate.length === 0) return <StatoVuoto testo="Nessuna persona con questo nome" />;
  return (
    <ul className="blocco rete-lista">
      {trovate.map((t) => (
        <VocePersona key={t.persona.id} a={ROTTE.confronto(daId, t.persona.id)} nome={nomeCompleto(t.persona)}
          incarico={testoIncaricoRete(t.incarico, t.oggi)} attendibilita={t.incarico?.attendibilita} />
      ))}
    </ul>
  );
}
