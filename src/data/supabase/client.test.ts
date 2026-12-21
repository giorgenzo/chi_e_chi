// La libreria vera di Supabase con una `fetch` finta: prova cosa chiede e come legge le risposte, senza rete.
import { describe, expect, it } from 'vitest';
import { creaClient } from './client';
import { leggiTabella } from './lettura';
import { righeDaiJson } from './righeDiProva';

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
