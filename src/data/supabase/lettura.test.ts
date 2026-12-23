import { describe, expect, it } from 'vitest';
import { clientFinto } from './clientFinto';
import { ErroreDati } from './errori';
import { leggiTabella, leggiTutto } from './lettura';
import { CHIAVI, type NomeTabella, type Tabelle } from './righe';
import { righeDaiJson } from './righeDiProva';

const righe = righeDaiJson();
const quante = (t: Tabelle) => Object.fromEntries((Object.keys(CHIAVI) as NomeTabella[]).map((n) => [n, t[n].length]));

describe('lettura a pagine', () => {
  it('nessuna tabella è troncata, con il limite di 1000 righe', async () => {
    const client = clientFinto(righe);
    const lette = await leggiTutto(client);
    expect(quante(lette)).toEqual(quante(righe));
    expect(lette.incarichi).toHaveLength(1146);
    expect(new Set(lette.incarichi.map((i) => i.id)).size).toBe(1146);
    expect(client.richieste.filter((r) => r.tabella === 'incarichi').map((r) => r.da)).toEqual([0, 1000]);
  });

  it('nemmeno se il limite del progetto è più basso di 1000', async () => {
    expect(quante(await leggiTutto(clientFinto(righe, { massimo: 100 })))).toEqual(quante(righe));
  });

  it('una tabella vuota è una tabella vuota', async () => {
    expect(await leggiTabella(clientFinto({ ...righe, ruoli_vacanti: [] }), 'ruoli_vacanti')).toEqual([]);
  });

  it('se le righe non arrivano tutte, è un errore', async () => {
    const monco = clientFinto(righe, { massimo: 0 });
    await expect(leggiTabella(monco, 'club')).rejects.toThrow('Lettura incompleta (club): 0 righe su 281.');
  });

  it('un errore su una sola tabella ferma tutto', async () => {
    const client = clientFinto(righe, { errore: (t) => (t === 'fonti' ? { message: 'TypeError: fetch failed' } : undefined) });
    await expect(leggiTutto(client)).rejects.toThrow('Lettura fallita (fonti): TypeError: fetch failed');
    await expect(leggiTutto(client)).rejects.toBeInstanceOf(ErroreDati);
  });

  it('senza login il permesso è negato', async () => {
    const client = clientFinto(righe, { errore: () => ({ message: 'permission denied', code: '42501' }) });
    await expect(leggiTutto(client)).rejects.toThrow('Accesso negato (organizzazioni)');
  });

  it('chi non è Membro riceve liste vuote: è accesso negato, e non si legge altro', async () => {
    const client = clientFinto({ ...righe, organizzazioni: [] });
    await expect(leggiTutto(client)).rejects.toThrow('Accesso negato');
    expect(client.richieste.map((r) => r.tabella)).toEqual(['organizzazioni']);
  });

  it('con due organizzazioni si ferma', async () => {
    const due = [...righe.organizzazioni, { id: 'org-altra', nome: 'Altra', data_riferimento: null }];
    await expect(leggiTutto(clientFinto({ ...righe, organizzazioni: due }))).rejects.toThrow('più organizzazioni');
  });
});
