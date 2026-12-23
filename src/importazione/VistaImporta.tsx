// «Importa da file»: il disegno. Riceve la fase (StatoImporto) e dice «ho scelto questo file», «conferma»…
import { IconaIndietro } from '../components/Icone';
import type { Anteprima, Voce } from './anteprima';
import type { FileScelto } from './lettura';
import type { FaseImporto } from './StatoImporto';
import './importa.css';

export interface AzioniImporta {
  onIndietro(): void;
  onFile(file: FileScelto): void;
  onConferma(): void;
  onRiprova(): void;
  onAnnulla(): void;
  onCoda(): void;
}

const proposte = (n: number) => (n === 1 ? '1 proposta' : `${n} proposte`);

function Categoria({ titolo, voci }: { titolo: string; voci: Voce[] }) {
  if (voci.length === 0) {
    return <div className="importa-categoria vuota"><span>{titolo}</span><span className="numero">0</span></div>;
  }
  return (
    <details className="importa-categoria">
      <summary><span>{titolo}</span><span className="numero">{voci.length}</span></summary>
      <ul>
        {voci.map((v) => (
          <li key={v.riga}>
            <span className="meta numero">Riga {v.riga}</span>
            <span className="importa-testo">{v.testo}</span>
            {v.motivo && <span className="meta">{v.motivo}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

function VistaAnteprima({ nomeFile, anteprima: a, onConferma, onAnnulla }: {
  nomeFile: string; anteprima: Anteprima; onConferma: () => void; onAnnulla: () => void;
}) {
  const n = a.entrano.length;
  return (
    <>
      <p className="meta importa-file">{nomeFile} · stagione {a.stagione}. Non è ancora stato scritto niente.</p>
      <div className="importa-categorie">
        <Categoria titolo="Entrano in coda" voci={a.entrano} />
        <Categoria titolo="Già presenti" voci={a.presenti} />
        <Categoria titolo="Già in coda" voci={a.inCoda} />
        <Categoria titolo="Dubbi" voci={a.dubbi} />
        <Categoria titolo="Scartate" voci={a.scartate} />
        <Categoria titolo="Ignorate (Non trovato)" voci={a.ignorate} />
        <div className="importa-categoria vuota">
          <span>Celle vietate scartate</span><span className="numero">{a.celleScartate}</span>
        </div>
      </div>
      {n === 0 && <p className="meta">Nessuna riga da mettere in coda.</p>}
      <div className="importa-azioni">
        <button type="button" className="tasto-contorno tocco importa-tasto" onClick={onAnnulla}>Annulla</button>
        {n > 0 && (
          <button type="button" className="importa-tasto importa-primario tocco" onClick={onConferma}>
            Metti in coda {proposte(n)}
          </button>
        )}
      </div>
    </>
  );
}

export function VistaImporta({ fase, onIndietro, onFile, onConferma, onRiprova, onAnnulla, onCoda }: { fase: FaseImporto } & AzioniImporta) {
  return (
    <main className="schermata importa">
      <header className="testata">
        <button type="button" className="tasto-icona" aria-label="Indietro" onClick={onIndietro}><IconaIndietro /></button>
        <h1 className="titolo">Importa da file</h1>
      </header>

      {fase.tipo === 'scelta' && (
        <>
          <p>Scegli un file .xlsx (foglio «Incarichi») o .csv compilato con il modello. Al massimo 3000 righe e 5 MB.</p>
          <p className="meta">
            Il file si legge sul tuo dispositivo e non viene caricato da nessuna parte. Prima vedi l’anteprima; poi le
            righe buone entrano in «Da approvare»: nell’app non cambia niente finché non approvi.
          </p>
          {fase.errore && <p className="importa-errore" role="alert">{fase.errore}</p>}
          <label className="importa-tasto importa-primario importa-scegli tocco">
            Scegli il file
            <input type="file" className="sr-only"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = ''; // lo stesso file si può scegliere di nuovo, dopo averlo corretto
                if (file) onFile(file);
              }} />
          </label>
        </>
      )}

      {fase.tipo === 'lettura' && <p className="meta importa-attesa" aria-busy="true" role="status">Leggo {fase.nomeFile}…</p>}

      {fase.tipo === 'anteprima' && (
        <VistaAnteprima nomeFile={fase.nomeFile} anteprima={fase.anteprima} onConferma={onConferma} onAnnulla={onAnnulla} />
      )}

      {fase.tipo === 'scrittura' && (
        <p className="meta importa-attesa" aria-busy="true" role="status">
          Scrivo in coda… {fase.scritte} di {fase.totale}
        </p>
      )}

      {fase.tipo === 'interrotta' && (
        <>
          <p className="importa-errore" role="alert">{fase.errore}</p>
          <p>Entrate in coda: {fase.scritte} di {fase.totale}. «Riprova» scrive solo quelle che mancano.</p>
          <div className="importa-azioni">
            <button type="button" className="tasto-contorno tocco importa-tasto" onClick={onCoda}>Vai alla coda</button>
            <button type="button" className="importa-tasto importa-primario tocco" onClick={onRiprova}>Riprova</button>
          </div>
        </>
      )}

      {fase.tipo === 'fatto' && (
        <>
          <p className="importa-fatto" role="status">{proposte(fase.scritte)} in coda</p>
          {fase.saltate > 0 && (
            <p className="meta">
              {fase.saltate} non scritte: nel frattempo i dati o la coda sono cambiati. Ricarica il file per vedere perché.
            </p>
          )}
          <div className="importa-azioni">
            <button type="button" className="tasto-contorno tocco importa-tasto" onClick={onAnnulla}>Importa un altro file</button>
            <button type="button" className="importa-tasto importa-primario tocco" onClick={onCoda}>Vai alla coda</button>
          </div>
        </>
      )}
    </main>
  );
}
