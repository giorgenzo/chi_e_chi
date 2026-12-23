import { useEffect, useState, type FormEvent } from 'react';
import { Logo } from '../components/Stemma';
import { Campo, Cornice, MessaggioErrore, useInvio } from './campi';
import { codiceValido, type AttivazioneInCorso, type Messaggio } from './sessione';

/** Raggruppa la chiave a blocchi di 4 per leggerla e ricopiarla meglio. */
export const chiaveAGruppi = (chiave: string) => chiave.replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ');

/** Il codice QR arriva dalla libreria come immagine SVG (data URI): se ha un'altra forma non lo si mostra. */
export const qrSicuro = (qr: string) => (/^data:image\/svg\+xml/i.test(qr) ? qr : undefined);

interface VistaProps {
  /** Assente finché l'attivazione non è pronta. */
  attivazione?: AttivazioneInCorso;
  codice: string;
  errore?: string;
  occupato?: boolean;
  copiata?: boolean;
  onCodice: (v: string) => void;
  onInvia: () => void;
  onCopia: () => void;
  onEsci: () => void;
}

export function VistaAttivazione({ attivazione, codice, errore, occupato, copiata, onCodice, onInvia, onCopia, onEsci }: VistaProps) {
  const invia = (e: FormEvent) => { e.preventDefault(); onInvia(); };
  const qr = attivazione && qrSicuro(attivazione.qr);
  return (
    <Cornice titolo="Attiva la verifica in due passaggi" logo={<Logo size={40} />}
      testo="Serve a ogni accesso, per proteggere i dati. Ci vuole un minuto.">
      <ol className="auth-passi">
        <li>Apri un’app di autenticazione sul telefono e aggiungi un nuovo account.</li>
        <li>Copia la chiave qui sotto e incollala nell’app. Se l’app è su un altro telefono, inquadra il codice QR.</li>
        <li>Scrivi qui il codice di 6 cifre che l’app ti mostra.</li>
      </ol>
      {attivazione ? (
        <>
          {qr && <div className="auth-qr"><img src={qr} alt="Codice QR da inquadrare con l’app di autenticazione" /></div>}
          <div className="auth-chiave">
            <code aria-label="Chiave da scrivere nell’app di autenticazione">{chiaveAGruppi(attivazione.chiave)}</code>
            <button type="button" className="tasto-contorno tocco" onClick={onCopia}>{copiata ? 'Copiata' : 'Copia'}</button>
          </div>
        </>
      ) : (
        !errore && <p className="testo" role="status">Preparo il codice…</p>
      )}
      <form onSubmit={invia} noValidate>
        <Campo etichetta="Codice di 6 cifre" className="codice" name="codice" inputMode="numeric"
          autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} errore={!!errore && !!attivazione}
          value={codice} onChange={(e) => onCodice(e.target.value)} />
        <MessaggioErrore testo={errore} />
        <button type="submit" className="auth-tasto tocco" disabled={!attivazione || occupato || !codiceValido(codice)}>
          {occupato ? 'Verifica in corso…' : 'Attiva'}
        </button>
      </form>
      <button type="button" className="tasto-contorno tocco" onClick={onEsci}>Esci</button>
    </Cornice>
  );
}

/** Prima attivazione: QR, chiave da copiare e primo codice. Dopo, a ogni accesso basta il codice. */
export function Attiva2FA({ onPrepara, onConferma, onEsci }: {
  onPrepara: () => Promise<AttivazioneInCorso | { errore: string }>;
  onConferma: (fattoreId: string, codice: string) => Promise<Messaggio>;
  onEsci: () => void;
}) {
  const [attivazione, setAttivazione] = useState<AttivazioneInCorso>();
  const [erroreAvvio, setErroreAvvio] = useState<string>();
  const [codice, setCodice] = useState('');
  const [copiata, setCopiata] = useState(false);

  useEffect(() => {
    let vivo = true;
    void onPrepara().then((r) => {
      if (!vivo) return; // un'attivazione scartata (StrictMode, o schermata chiusa) non si mostra
      if ('errore' in r) setErroreAvvio(r.errore);
      else setAttivazione(r);
    });
    return () => { vivo = false; };
    // Si prepara una volta sola per schermata.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { occupato, errore, invia } = useInvio(async () => {
    if (!attivazione) return undefined;
    const m = await onConferma(attivazione.fattoreId, codice);
    if (m) setCodice('');
    return m;
  });

  const copia = () => {
    if (!attivazione) return;
    try {
      void navigator.clipboard.writeText(attivazione.chiave).then(() => setCopiata(true), () => {});
    } catch { /* senza permesso per gli appunti si copia a mano: la chiave è selezionabile */ }
  };

  return <VistaAttivazione attivazione={attivazione} codice={codice} errore={erroreAvvio ?? errore}
    occupato={occupato} copiata={copiata} onCodice={setCodice} onInvia={() => void invia()} onCopia={copia} onEsci={onEsci} />;
}
