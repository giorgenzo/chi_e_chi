// La libreria vera di Supabase con una `fetch` finta: prova cosa chiede e come legge le risposte, senza rete.
import { describe, expect, it } from 'vitest';
import { creaClient } from './client';
import { leggiTabella } from './lettura';
import { righeDaiJson } from './righeDiProva';
import { indirizzo } from '../../auth/clienteFinto';

const URL_PROVA = 'https://progetto.example.test';
const CHIAVE = 'sb_publishable_finta';

describe('client Supabase', () => {
  it('legge a pagine, in ordine, con il conteggio totale e la sola chiave «publishable»', async () => {
    const { incarichi } = righeDaiJson();
    const richieste: { url: URL; intestazioni: Headers }[] = [];
    const finta: typeof fetch = async (indirizzo, opzioni) => {
      const url = new URL(String(indirizzo));
      richieste.push({ url, intestazioni: new Headers(opzioni?.headers) });
      const da = Number(url.searchParams.get('offset'));
      const pagina = incarichi.slice(da, da + Number(url.searchParams.get('limit')));
      return new Response(JSON.stringify(pagina), {
        status: 206,
        headers: { 'content-type': 'application/json', 'content-range': `${da}-${da + pagina.length - 1}/${incarichi.length}` },
      });
    };
    const lette = await leggiTabella(creaClient(URL_PROVA, CHIAVE, { fetch: finta }), 'incarichi');

    expect(lette).toEqual(incarichi);
    expect(richieste.map((r) => r.url.pathname)).toEqual(['/rest/v1/incarichi', '/rest/v1/incarichi']);
    expect(richieste.map((r) => r.url.searchParams.get('offset'))).toEqual(['0', '1000']);
    expect(richieste[0].url.searchParams.get('order')).toBe('id.asc');
    expect(richieste[0].intestazioni.get('prefer')).toContain('count=exact');
    expect(richieste[0].intestazioni.get('apikey')).toBe(CHIAVE);
  });

  it('un rifiuto del database diventa «Accesso negato»', async () => {
    const finta: typeof fetch = async () => new Response(
      JSON.stringify({ code: '42501', message: 'permission denied for table organizzazioni' }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    );
    await expect(leggiTabella(creaClient(URL_PROVA, CHIAVE, { fetch: finta }), 'organizzazioni'))
      .rejects.toThrow('Accesso negato (organizzazioni): permission denied for table organizzazioni');
  });
});

describe('client condiviso: la libreria vera ha ciò che accesso e 2FA usano', () => {
  const client = creaClient(URL_PROVA, CHIAVE, { fetch: async () => new Response('{}') });

  it('espone accesso, uscita, ascolto della sessione e le funzioni MFA', () => {
    const { auth } = client;
    for (const f of ['getSession', 'signInWithPassword', 'signOut', 'onAuthStateChange']) {
      expect(typeof (auth as unknown as Record<string, unknown>)[f], f).toBe('function');
    }
    for (const f of ['getAuthenticatorAssuranceLevel', 'listFactors', 'enroll', 'challenge', 'verify', 'unenroll']) {
      expect(typeof (auth.mfa as unknown as Record<string, unknown>)[f], f).toBe('function');
    }
    expect(typeof client.from).toBe('function');
  });

  it('l’accesso con password chiede alla sola chiave «publishable» e salva la sessione nel client', async () => {
    const richieste: { url: URL; corpo: string; intestazioni: Headers }[] = [];
    const finta: typeof fetch = async (destinazione, opzioni) => {
      richieste.push({
        url: new URL(String(destinazione)), corpo: String(opzioni?.body ?? ''), intestazioni: new Headers(opzioni?.headers),
      });
      return new Response(JSON.stringify({
        access_token: 'token-finto', token_type: 'bearer', expires_in: 3600, refresh_token: 'rinnovo-finto',
        user: { id: 'u-1', email: indirizzo('persona'), aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const c = creaClient(URL_PROVA, CHIAVE, { fetch: finta });
    const { data, error } = await c.auth.signInWithPassword({ email: indirizzo('persona'), password: 'password-finta' });
    expect(error).toBeNull();
    expect(data?.session?.user.id).toBe('u-1');
    expect(richieste).toHaveLength(1);
    expect(richieste[0].url.pathname).toBe('/auth/v1/token');
    expect(richieste[0].url.searchParams.get('grant_type')).toBe('password');
    expect(richieste[0].intestazioni.get('apikey')).toBe(CHIAVE);
    expect((await c.auth.getSession()).data?.session?.user.id).toBe('u-1');
    // Il servizio dati e l'accesso usano lo stesso client: dopo l'accesso le letture partono con il token.
    await leggiTabella(c, 'organizzazioni').catch(() => {});
    expect(richieste.at(-1)?.intestazioni.get('authorization')).toBe('Bearer token-finto');
  });
});
