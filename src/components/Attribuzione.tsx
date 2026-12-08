import type { Attribuzione as DatiAttribuzione } from '../domain/types';
import { giornoMese } from '../lib/date';

/**
 * Riga di attribuzione della classifica: data, fonte e licenza (CC BY-SA 4.0).
 * È l'UNICO posto dell'app con link veri e apribili: li chiede la licenza.
 * Tutte le altre fonti sono inventate e si mostrano come testo.
 */
export function Attribuzione({ a }: { a: DatiAttribuzione }) {
  return (
    <p className="attribuzione">
      Classifica al {giornoMese(a.dataVersione)}
      {a.segnaposto && <span className="segnaposto"> (valori di prova)</span>}
      {' · '}
      <a href={a.url} target="_blank" rel="noopener noreferrer" title={a.titolo}>{a.fonte}</a>
      {', '}
      <a href={a.licenzaUrl} target="_blank" rel="noopener noreferrer">{a.licenza}</a>
    </p>
  );
}
