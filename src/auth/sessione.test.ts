// Il cancello di accesso con un client finto, senza rete: a che punto si trova l'utente e cosa vede.
import { describe, expect, it, vi } from 'vitest';
import type { DataService } from '../data/DataService';
import { clienteFinto, CODICE_GIUSTO, indirizzo, type UtenteFinto } from './clienteFinto';
import {
  codiceValido, MESSAGGI, messaggioAccesso, messaggioCodice, ripulisciCodice, Sessione, type Fase,
} from './sessione';

const SENZA_2FA: UtenteFinto = { id: 'u-nuovo', email: indirizzo('nuovo'), password: 'password-finta-1' };
const CON_2FA: UtenteFinto = {
  id: 'u-attivo', email: indirizzo('attivo'), password: 'password-finta-2',
  fattori: [{ id: 'f-esistente', factor_type: 'totp', status: 'verified' }],
  membri: [{ ruolo: 'collaboratore', stato: 'attivo' }],
};
const ALTRO: UtenteFinto = {
  id: 'u-altro', email: indirizzo('altro'), password: 'password-finta-3',
  fattori: [{ id: 'f-altro', factor_type: 'totp', status: 'verified' }],
};

function prepara(utenti = [SENZA_2FA, CON_2FA, ALTRO]) {
  const client = clienteFinto(utenti);
  const servizi: DataService[] = [];
  const alCambioServizio = vi.fn();
  const sessione = new Sessione(client, {
    creaServizio: () => {
      const s = {} as DataService;
      servizi.push(s);
      return s;
    },
    alCambioServizio,
  });
  const fase = (): Fase['tipo'] => sessione.leggi().fase.tipo;
  return { client, sessione, servizi, alCambioServizio, fase };
}

/** Il «dopo» di una richiesta che la libreria manda in un altro turno (eventi di sessione). */
const turno = () => new Promise((ok) => setTimeout(ok, 5));

describe('accesso con email e password', () => {
  it('senza sessione salvata si parte dall’accesso, e non c’è servizio dati', async () => {
    const { sessione, fase, servizi } = prepara();
    expect(fase()).toBe('avvio');
    await sessione.avvia();
    expect(fase()).toBe('accesso');
    expect(sessione.leggi().servizio).toBeUndefined();
    expect(servizi).toHaveLength(0);
  });

  it('email sbagliata e password sbagliata danno lo stesso messaggio, e si resta all’accesso', async () => {
    const { sessione, fase } = prepara();
    await sessione.avvia();
    const emailSbagliata = await sessione.accedi(indirizzo('sconosciuto'), CON_2FA.password);
    const passwordSbagliata = await sessione.accedi(CON_2FA.email, 'password-sbagliata');
    expect(emailSbagliata).toBe(MESSAGGI.credenziali);
    expect(passwordSbagliata).toBe(emailSbagliata);
    expect(fase()).toBe('accesso');
  });

  it('senza rete lo dice, senza far pensare che la password sia sbagliata', async () => {
    const { sessione, client } = prepara();
    await sessione.avvia();
    client.rete = false;
    expect(await sessione.accedi(CON_2FA.email, CON_2FA.password)).toBe(MESSAGGI.rete);
    expect(messaggioAccesso({ message: 'x', status: 429 })).toBe(MESSAGGI.troppi);
    expect(messaggioAccesso({ message: 'x', status: 400 })).toBe(MESSAGGI.credenziali);
  });

  it('spazi attorno all’email non contano', async () => {
    const { sessione, fase } = prepara();
    await sessione.avvia();
    expect(await sessione.accedi(`  ${CON_2FA.email} `, CON_2FA.password)).toBeUndefined();
    expect(fase()).toBe('verifica-2fa');
  });
});

describe('2FA obbligatoria', () => {
  it('utente senza fattore verificato → attivazione, e ancora niente servizio dati', async () => {
    const { sessione, fase, servizi } = prepara();
    await sessione.avvia();
    expect(await sessione.accedi(SENZA_2FA.email, SENZA_2FA.password)).toBeUndefined();
    expect(fase()).toBe('attiva-2fa');
    expect(sessione.leggi().servizio).toBeUndefined();
    expect(servizi).toHaveLength(0);
  });

  it('attivazione: QR e chiave dalla libreria, codice sbagliato no, codice giusto → app', async () => {
    const { sessione, fase, servizi, client } = prepara();
    await sessione.avvia();
    await sessione.accedi(SENZA_2FA.email, SENZA_2FA.password);

    const att = await sessione.preparaAttivazione();
    if ('errore' in att) throw new Error(att.errore);
    expect(att.qr).toMatch(/^data:image\/svg\+xml/);
    expect(att.chiave).toBe('ABCDEFGHJKLMNPQR');

    expect(await sessione.confermaAttivazione(att.fattoreId, '000000')).toBe(MESSAGGI.codice);
    expect(fase()).toBe('attiva-2fa');
    expect(servizi).toHaveLength(0);

    expect(await sessione.confermaAttivazione(att.fattoreId, CODICE_GIUSTO)).toBeUndefined();
    expect(fase()).toBe('pronto');
    expect(servizi).toHaveLength(1);
    expect(sessione.leggi().servizio).toBe(servizi[0]);
    expect(client.stato.fattori.map((f) => f.status)).toEqual(['verified']);
  });

  it('le attivazioni lasciate a metà si tolgono prima di crearne una nuova', async () => {
    const lasciata: UtenteFinto = {
      ...SENZA_2FA, fattori: [{ id: 'f-vecchio', factor_type: 'totp', status: 'unverified' }],
    };
    const { sessione, client } = prepara([lasciata]);
    await sessione.avvia();
    await sessione.accedi(lasciata.email, lasciata.password);
    const att = await sessione.preparaAttivazione();
    expect('errore' in att).toBe(false);
    expect(client.chiamate).toContain('unenroll');
    expect(client.stato.fattori.map((f) => f.id)).not.toContain('f-vecchio');
    expect(client.stato.fattori).toHaveLength(1);
  });

  it('utente con 2FA e sessione aal1 → verifica; codice giusto → app', async () => {
    const { sessione, fase, servizi, client } = prepara();
    await sessione.avvia();
    await sessione.accedi(CON_2FA.email, CON_2FA.password);
    expect(fase()).toBe('verifica-2fa');
    expect(client.stato.livello).toBe('aal1');
    expect(sessione.leggi().servizio).toBeUndefined();

    expect(await sessione.verifica('111111')).toBe(MESSAGGI.codice);
    expect(fase()).toBe('verifica-2fa');
    expect(servizi).toHaveLength(0);

    expect(await sessione.verifica(CODICE_GIUSTO)).toBeUndefined();
    expect(fase()).toBe('pronto');
    expect(client.stato.livello).toBe('aal2');
    expect(servizi).toHaveLength(1);
  });

  it('il codice si scrive anche a gruppi; con meno o più di 6 cifre non si chiede nemmeno al servizio', async () => {
    expect(ripulisciCodice('123 456')).toBe('123456');
    expect(ripulisciCodice('123-456')).toBe('123456');
    expect([codiceValido('123 456'), codiceValido('12345'), codiceValido('1234567'), codiceValido('12345a')])
      .toEqual([true, false, false, false]);

    const { sessione, client, fase } = prepara();
    await sessione.avvia();
    await sessione.accedi(CON_2FA.email, CON_2FA.password);
    expect(await sessione.verifica('12345')).toBe(MESSAGGI.codice);
    expect(client.chiamate).not.toContain('verify');
    expect(await sessione.verifica('123 456')).toBeUndefined();
    expect(fase()).toBe('pronto');
  });

  it('sessione salvata già a aal2: si apre direttamente l’app', async () => {
    const { sessione, client, fase, servizi } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    expect(fase()).toBe('pronto');
    expect(servizi).toHaveLength(1);
  });

  it('sessione salvata ma solo aal1 (password senza codice): non si apre l’app', async () => {
    const { sessione, client, fase, servizi } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal1');
    await sessione.avvia();
    expect(fase()).toBe('verifica-2fa');
    expect(servizi).toHaveLength(0);
    client.salvaSessione(SENZA_2FA.id, 'aal1');
    await sessione.ricalcola();
    expect(fase()).toBe('attiva-2fa');
    expect(servizi).toHaveLength(0);
  });

  it('senza rete, un codice dà il messaggio di rete e non quello del codice', async () => {
    const { sessione, client } = prepara();
    await sessione.avvia();
    await sessione.accedi(CON_2FA.email, CON_2FA.password);
    client.rete = false;
    expect(await sessione.verifica(CODICE_GIUSTO)).toBe(MESSAGGI.rete);
    expect(messaggioCodice({ message: 'x', status: 400, code: 'mfa_verification_failed' })).toBe(MESSAGGI.codice);
  });

  it('se non si riesce a sapere a che punto si è (rete), è uno stato a parte, con nuovo tentativo', async () => {
    const { sessione, client, fase } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    client.rete = false;
    await sessione.avvia();
    expect(fase()).toBe('errore');
    expect(sessione.leggi().servizio).toBeUndefined();
    client.rete = true;
    await sessione.ricalcola();
    expect(fase()).toBe('pronto');
  });
});

describe('uscita e cambio di utente', () => {
  it('uscendo si butta il servizio e si svuota la cache; un nuovo accesso ne crea uno nuovo', async () => {
    const { sessione, client, fase, servizi, alCambioServizio } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    const primo = sessione.leggi().servizio;
    expect(primo).toBe(servizi[0]);
    expect(alCambioServizio).toHaveBeenCalledTimes(1); // al primo servizio

    await sessione.esci();
    expect(fase()).toBe('accesso');
    expect(sessione.leggi().servizio).toBeUndefined();
    expect(alCambioServizio).toHaveBeenCalledTimes(2); // all'uscita

    await sessione.accedi(CON_2FA.email, CON_2FA.password);
    await sessione.verifica(CODICE_GIUSTO);
    expect(fase()).toBe('pronto');
    const secondo = sessione.leggi().servizio;
    expect(secondo).toBe(servizi[1]);
    expect(secondo).not.toBe(primo);
  });

  it('un altro utente sullo stesso telefono non eredita il servizio del primo', async () => {
    const { sessione, client, servizi, alCambioServizio } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    await sessione.esci();
    await sessione.accedi(ALTRO.email, ALTRO.password);
    await sessione.verifica(CODICE_GIUSTO);
    expect(servizi).toHaveLength(2);
    expect(sessione.leggi().servizio).toBe(servizi[1]);
    expect(alCambioServizio).toHaveBeenCalledTimes(3);
  });

  it('se la sessione cambia utente senza passare dall’uscita (altra scheda), servizio nuovo e cache svuotata', async () => {
    const { sessione, client, fase, servizi, alCambioServizio } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    expect(servizi).toHaveLength(1);

    // L'altra scheda ha fatto accedere un altro utente, ancora a aal1: l'app si chiude subito.
    client.salvaSessione(ALTRO.id, 'aal1');
    client.emetti('SIGNED_IN', client.stato.sessione);
    await turno();
    expect(fase()).toBe('verifica-2fa');
    expect(sessione.leggi().servizio).toBeUndefined();
    expect(alCambioServizio).toHaveBeenCalledTimes(2);
  });

  it('un evento di accesso dello stesso utente (la libreria lo ripete) non ricrea il servizio', async () => {
    const { sessione, client, servizi, alCambioServizio } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    client.emetti('SIGNED_IN', client.stato.sessione);
    client.emetti('TOKEN_REFRESHED', client.stato.sessione);
    await turno();
    expect(servizi).toHaveLength(1);
    expect(alCambioServizio).toHaveBeenCalledTimes(1);
  });

  it('un’uscita da un’altra scheda chiude anche questa', async () => {
    const { sessione, client, fase } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    client.stato.sessione = null;
    client.emetti('SIGNED_OUT', null);
    await turno();
    expect(fase()).toBe('accesso');
    expect(sessione.leggi().servizio).toBeUndefined();
  });

  it('dopo `ferma` non si ascolta più', async () => {
    const { sessione, client, fase } = prepara();
    client.salvaSessione(CON_2FA.id, 'aal2');
    await sessione.avvia();
    sessione.ferma();
    client.stato.sessione = null;
    client.emetti('SIGNED_OUT', null);
    await turno();
    expect(fase()).toBe('pronto');
  });

  it('chi si iscrive riceve gli aggiornamenti dello stato', async () => {
    const { sessione } = prepara();
    const visti: Fase['tipo'][] = [];
    const smetti = sessione.iscrivi(() => visti.push(sessione.leggi().fase.tipo));
    await sessione.avvia();
    await sessione.accedi(SENZA_2FA.email, SENZA_2FA.password);
    smetti();
    await sessione.esci();
    expect(visti).toEqual(['accesso', 'attiva-2fa']);
  });
});

describe('preparazione della 2FA', () => {
  async function inAttivazione() {
    const p = prepara();
    await p.sessione.avvia();
    await p.sessione.accedi(SENZA_2FA.email, SENZA_2FA.password);
    const enroll = vi.spyOn(p.client.auth.mfa, 'enroll');
    return { ...p, enroll };
  }

  it('due chiamate insieme (StrictMode) fanno un solo `enroll` e danno lo stesso fattore', async () => {
    const { client, sessione, enroll } = await inAttivazione();
    const [a, b] = await Promise.all([sessione.preparaAttivazione(), sessione.preparaAttivazione()]);
    expect(enroll).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(a).toMatchObject({ fattoreId: client.stato.fattori[0].id });
    expect(client.chiamate).not.toContain('unenroll');
  });

  it('dopo un fallimento una nuova chiamata riparte', async () => {
    const { client, sessione, enroll } = await inAttivazione();
    client.rete = false;
    expect(await sessione.preparaAttivazione()).toEqual({ errore: MESSAGGI.rete });
    client.rete = true;
    expect(await sessione.preparaAttivazione()).toHaveProperty('fattoreId');
    expect(enroll).toHaveBeenCalledTimes(1); // senza rete si era fermata all'elenco dei fattori
  });

  it('ogni fattore creato ha un nome diverso, con data e ora', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { sessione, enroll } = await inAttivazione();
      vi.setSystemTime(new Date('2026-12-23T10:00:00.000Z'));
      await sessione.preparaAttivazione();
      vi.setSystemTime(new Date('2026-12-23T10:00:01.000Z'));
      await sessione.preparaAttivazione();
      expect(enroll.mock.calls.map(([p]) => p.friendlyName)).toEqual([
        'totp 2026-12-23T10:00:00.000Z', 'totp 2026-12-23T10:00:01.000Z',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});
