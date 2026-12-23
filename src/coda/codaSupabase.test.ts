// La coda su Supabase, con un client finto: cosa legge, cosa chiama, cosa traduce degli errori,
// e che il client non scrive mai nel catalogo.
import { describe, expect, it } from 'vitest';
import { clienteCodaFinto } from './clienteCodaFinto';
import { CodaSupabase } from './codaSupabase';
import { daErrorePostgrest, ErroreCoda, frasePerErrore } from './errori';

const riga = (id: string, altro: Record<string, unknown> = {}) => ({
  id, organizzazione_id: 'org', tipo: 'uscita', stato: 'in-attesa',
  contenuto: { prima: { incaricoId: 'i1' }, dopo: { fine: '2026-12-10' } },
  fonte: { tipo: 'conferma-interna', nome: 'Conferma interna del team' },
  attendibilita: 'alta', creata_da: 'utente-1', creata_il: '2026-12-10T10:00:00Z', decisa_da: null, decisa_il: null, nota: null,
  ...altro,
});

function creaClient(proposte = [riga('p1'), riga('p2', { creata_il: '2026-12-11T10:00:00Z' }), riga('p3', { stato: 'scartata', creata_il: '2026-12-09T10:00:00Z', decisa_il: '2026-12-12T08:00:00Z' })]) {
  return clienteCodaFinto({
    organizzazioni: [{ id: 'org', nome: 'Org', data_riferimento: null }],
    persone: [{ id: 'pe1', nome: 'Aldo', cognome: 'Alfa', nazionalita: null, profili: [] }],
    club: [{ id: 'c1', nome: 'Ics', citta: 'Ics', paese_id: 'it', colori: null, sigla: null }],
    ruoli: [{ id: 'r1', nome: 'Direttore sportivo', area: 'prima-squadra', multiplo: false, ordine: 1, competizioni: null, fuori_standard: false, in_riga_di: null, con_qualifica: false }],
    incarichi: [{ id: 'i1', persona_id: 'pe1', club_id: 'c1', ruolo_id: 'r1', dalla: '2025-26', alla: null, inizio: null, fine: null, qualifica: 'U17', fonte_id: 'f', verificato_il: '2026-12-01', attendibilita: 'alta' }],
    proposte,
  });
}

describe('lettura', () => {
  it('dà le proposte dalla più recente, con i nomi per i riferimenti e l’utente che guarda', async () => {
    const dati = await new CodaSupabase(creaClient()).leggi();
    expect(dati.proposte.map((p) => p.id)).toEqual(['p2', 'p1', 'p3']);
    expect(dati.utenteId).toBe('utente-1');
    expect(dati.riferimenti.persona('pe1')).toMatchObject({ nome: 'Aldo', cognome: 'Alfa' });
    expect(dati.riferimenti.club('c1')).toMatchObject({ nome: 'Ics' });
    expect(dati.riferimenti.ruolo('r1')).toMatchObject({ nome: 'Direttore sportivo' });
    expect(dati.riferimenti.incarico('i1')).toMatchObject({ personaId: 'pe1', clubId: 'c1', ruoloId: 'r1', qualifica: 'U17' });
  });

  it('una riga illeggibile non fa cadere l’elenco', async () => {
    const dati = await new CodaSupabase(creaClient([riga('buona'), riga('rotta', { contenuto: 'boh', fonte: null })])).leggi();
    expect(dati.proposte).toHaveLength(2);
    expect(dati.proposte.find((p) => p.id === 'rotta')!.problemi.length).toBeGreaterThan(0);
  });

  it('conta le proposte in attesa con un filtro sul database', async () => {
    const client = creaClient();
    expect(await new CodaSupabase(client).inAttesa()).toBe(2);
    expect(client.letture.at(-1)).toEqual({ tabella: 'proposte', filtri: [['stato', 'in-attesa']] });
  });

  it('chi non è Membro di un’organizzazione non ha niente da vedere', async () => {
    const client = creaClient();
    client.tabelle.organizzazioni = [];
    await expect(new CodaSupabase(client).leggi()).rejects.toMatchObject({ codice: 'non-autorizzato' });
  });

  it('un errore del database diventa un errore della coda, senza testi tecnici', async () => {
    const client = creaClient();
    client.erroreLettura = (t) => (t === 'proposte' ? { message: 'permission denied for table proposte', code: '42501' } : undefined);
    const errore = await new CodaSupabase(client).leggi().catch((e: unknown) => e);
    expect(errore).toBeInstanceOf(ErroreCoda);
    expect(frasePerErrore(errore)).not.toMatch(/permission denied|table/i);
  });
});

describe('approvazione', () => {
  it('chiama la funzione del server con organizzazione, proposta e nota (vuota = nessuna)', async () => {
    const client = creaClient();
    const coda = new CodaSupabase(client);
    await coda.approva('p1', '  Visto  ');
    await coda.approva('p2');
    await coda.approva('p2', '   ');
    expect(client.chiamateRpc).toEqual([
      { nome: 'approva_proposta', argomenti: { p_organizzazione: 'org', p_id: 'p1', p_nota: 'Visto' } },
      { nome: 'approva_proposta', argomenti: { p_organizzazione: 'org', p_id: 'p2', p_nota: null } },
      { nome: 'approva_proposta', argomenti: { p_organizzazione: 'org', p_id: 'p2', p_nota: null } },
    ]);
  });

  it.each([
    ['codice:ruolo-occupato', 'Il ruolo è già occupato: proponi prima l’uscita.'],
    ['codice:da-verificare', 'Prima di approvare scegli l’attendibilità: alta, media o fonti discordanti.'],
    ['codice:non-in-attesa', 'Questa proposta è già stata decisa.'],
    ['codice:non-autorizzato', 'Non hai il permesso di decidere sulle proposte.'],
    ['codice:ruolo-con-titolare', 'Il ruolo ha ancora un titolare: proponi prima l’uscita.'],
  ])('un errore del server «%s» si legge in italiano', async (details, frase) => {
    const client = creaClient();
    client.rispostaRpc = () => ({ data: null, error: { message: 'testo tecnico P0001', details, code: 'P0001' } });
    const errore = await new CodaSupabase(client).approva('p1').catch((e: unknown) => e);
    expect(errore).toBeInstanceOf(ErroreCoda);
    expect(frasePerErrore(errore)).toBe(frase);
  });

  it('«contenuto non valido» porta la frase del server, che dice che cosa non torna', () => {
    const e = daErrorePostgrest({ message: 'La data di inizio non cade nella stagione indicata.', details: 'codice:contenuto-non-valido', code: 'P0001' });
    expect(frasePerErrore(e)).toBe('La data di inizio non cade nella stagione indicata.');
  });

  it('permesso negato senza codice, senza rete e guasti sconosciuti', () => {
    expect(daErrorePostgrest({ message: 'permission denied for function approva_proposta', code: '42501' }).codice).toBe('non-autorizzato');
    expect(daErrorePostgrest({ message: 'TypeError: Failed to fetch' }).codice).toBe('rete');
    const strano = daErrorePostgrest({ message: 'relation "x" does not exist', code: '42P01' });
    expect(strano.codice).toBe('sconosciuto');
    expect(frasePerErrore(strano)).not.toMatch(/relation|exist/i);
  });
});

describe('scarto e attendibilità', () => {
  it('scarta con un aggiornamento filtrato su organizzazione, proposta e «in attesa»', async () => {
    const client = creaClient();
    await new CodaSupabase(client).scarta('p1', ' Doppione ');
    expect(client.aggiornamenti).toEqual([{
      tabella: 'proposte', valori: { stato: 'scartata', nota: 'Doppione' },
      filtri: [['organizzazione_id', 'org'], ['id', 'p1'], ['stato', 'in-attesa']],
    }]);
    expect(client.tabelle.proposte.find((r) => r.id === 'p1')).toMatchObject({ stato: 'scartata' });
  });

  it('se la proposta non è più in attesa nessuna riga cambia, e l’errore lo dice', async () => {
    await expect(new CodaSupabase(creaClient()).scarta('p3')).rejects.toMatchObject({ codice: 'non-in-attesa' });
    await expect(new CodaSupabase(creaClient()).scarta('non-esiste')).rejects.toMatchObject({ codice: 'non-in-attesa' });
  });

  it('«Conferma come…» cambia solo l’attendibilità', async () => {
    const client = creaClient([riga('p1', { attendibilita: 'da-verificare' })]);
    await new CodaSupabase(client).confermaAttendibilita('p1', 'media');
    expect(client.aggiornamenti[0].valori).toEqual({ attendibilita: 'media' });
    expect(client.tabelle.proposte[0]).toMatchObject({ attendibilita: 'media', stato: 'in-attesa' });
  });
});

describe('il client non scrive mai nel catalogo', () => {
  it('qualsiasi cosa si faccia, gli aggiornamenti toccano solo `proposte` e l’unica chiamata è la funzione di approvazione', async () => {
    const client = creaClient();
    const coda = new CodaSupabase(client);
    await coda.leggi();
    await coda.inAttesa();
    await coda.approva('p1');
    await coda.scarta('p2');
    await coda.confermaAttendibilita('p2', 'alta').catch(() => {});
    expect(client.aggiornamenti.every((a) => a.tabella === 'proposte')).toBe(true);
    expect(client.chiamateRpc.every((c) => c.nome === 'approva_proposta')).toBe(true);
    expect(new Set(client.letture.map((l) => l.tabella))).toEqual(new Set(['organizzazioni', 'proposte', 'persone', 'club', 'ruoli', 'incarichi']));
  });
});
