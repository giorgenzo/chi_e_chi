import type { Attribuzione as DatiAttribuzione } from '../domain/types';

/** "2026-12-08" → "08/12/2026". */
function dataCompleta(iso: string): string {
  const [anno, mese, giorno] = iso.slice(0, 10).split('-');
  return `${giorno}/${mese}/${anno}`;
}

/**
 * Riga di attribuzione della classifica, sotto la classifica: fonte, voce (versione precisa) e licenza.
 * La data della classifica non si ripete: Esplora la mostra sotto i selettori.
 * È l'UNICO posto dell'app con link veri e apribili: li chiede la licenza.
 * Tutte le altre fonti sono inventate e si mostrano come testo.
 */
export function Attribuzione({ a }: { a: DatiAttribuzione }) {
  return (
    <p className="attribuzione">
      Classifica da Wikipedia, voce{' '}
      <a href={a.url} target="_blank" rel="noopener noreferrer">«{a.titolo}»</a>
      {' '}(versione del {dataCompleta(a.dataVersione)}),{' '}
      <a href={a.licenzaUrl} target="_blank" rel="noopener noreferrer">licenza {a.licenza}</a>. Dati rielaborati.
      {a.segnaposto && <span className="segnaposto"> (valori di prova)</span>}
    </p>
  );
}
