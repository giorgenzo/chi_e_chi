import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { DettaglioFonte } from '../data/DataService';
import { DettagliFonte } from './PannelloFonte';

const dettaglio = (indirizzo: string, attendibilita?: DettaglioFonte['attendibilita']): DettaglioFonte => ({
  rif: { tipo: 'incarico', id: 'i' },
  fonte: { id: 'f', nome: 'Giornale di prova', tipo: 'articolo', indirizzo },
  verificatoIl: '2026-12-05',
  attendibilita,
  club: { id: 'c', nome: 'Club di prova', citta: 'Prova', paeseId: 'it' },
  ruolo: 'Direttore sportivo',
  persona: { id: 'p', nome: 'Aldo', cognome: 'Esempio' },
});
const html = (d: DettaglioFonte) => renderToStaticMarkup(<DettagliFonte d={d} />);

describe('pannello Fonte', () => {
  it('fonte, data e attendibilità con la frase che la spiega', () => {
    const h = html(dettaglio('prova.example/a', 'media'));
    expect(h).toContain('Giornale di prova');
    expect(h).toContain('Verificato il 05/12/2026');
    expect(h).toContain('<span class="attendibilita media">Media</span>');
    expect(h).toContain('Riportata da una fonte secondaria identificabile.');
    expect(html(dettaglio('prova.example/a', 'alta'))).toContain('class="attendibilita alta"');
  });

  it('indirizzo inventato: la frase, nessun link e nessun indirizzo a schermo', () => {
    const h = html(dettaglio('prova.example/a', 'alta'));
    expect(h).toContain('Link disponibile con i dati reali');
    expect(h).not.toContain('<a ');
    expect(h).not.toContain('prova.example');
  });

  it('indirizzo web vero: "Apri articolo" in una nuova scheda', () => {
    const h = html(dettaglio('https://notizie.prova-sito.it/a', 'alta'));
    expect(h).toContain('<a class="fonte-link" href="https://notizie.prova-sito.it/a" target="_blank" rel="noopener noreferrer">Apri articolo</a>');
  });

  it('senza indirizzo web: nessun link e nessuna frase', () => {
    const h = html(dettaglio('Giornale di prova, pagina 3'));
    expect(h).not.toContain('<a ');
    expect(h).not.toContain('Link disponibile');
    expect(h).not.toContain('Attendibilità');
  });
});

describe('pannello Fonte: qualifica ufficiale', () => {
  it('c’è solo se l’incarico la ha', () => {
    expect(html(dettaglio('', 'alta'))).not.toContain('Qualifica ufficiale');
    expect(html({ ...dettaglio('', 'alta'), dicitura: 'Head of Recruitment' })).toContain('Qualifica ufficiale: Head of Recruitment');
  });
});
