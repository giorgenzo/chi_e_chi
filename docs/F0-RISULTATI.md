# Risultati della fase F0 — Demo 2

Ricerche del 03/12/2026, decisioni confermate l'08/12/2026. Piano: `docs/PIANO-DEMO-2.md`. Spec: `docs/DEMO-SPEC.md`.
Questo file contiene solo dati pubblici e **conteggi anonimi**: nessun nominativo e nessun dettaglio per club ricavato dal materiale privato del procuratore.

Legenda: **V** = verificato su una fonte · **D** = dedotto · **?** = non so.

## 1. Club della V1 (50) — confermati

Composizione 2026-27 verificata con almeno due fonti per competizione (Wikipedia, stampa sportiva). I colori servono solo allo stemma segnaposto.

### Serie A — 20 club (colori D, notori)
| Club | Città | Colori |
|---|---|---|
| Atalanta | Bergamo | nero / azzurro |
| Bologna | Bologna | rosso / blu |
| Cagliari | Cagliari | rosso / blu |
| Como | Como | blu / bianco |
| Fiorentina | Firenze | viola / bianco |
| Frosinone | Frosinone | giallo / blu |
| Genoa | Genova | rosso / blu |
| Inter | Milano | nero / azzurro |
| Juventus | Torino | bianco / nero |
| Lazio | Roma | celeste / bianco |
| Lecce | Lecce | giallo / rosso |
| Milan | Milano | rosso / nero |
| Monza | Monza | rosso / bianco |
| Napoli | Napoli | azzurro / bianco |
| Parma | Parma | giallo / blu |
| Roma | Roma | porpora / giallo ocra |
| Sassuolo | Sassuolo | nero / verde |
| Torino | Torino | granata / bianco |
| Udinese | Udine | bianco / nero |
| Venezia | Venezia | nero / arancione |

Neopromosse: Venezia, Frosinone, Monza. Retrocesse nel 2025-26: Cremonese, Hellas Verona, Pisa.

### Serie D, Girone A — 18 club
| Club | Città | Colori |
|---|---|---|
| Alessandria | Alessandria | grigio / bianco (D) |
| Asti | Asti | bianco / rosso (D) |
| Biellese | Biella | bianco / nero (V) |
| Borgosesia | Borgosesia | granata (V) / verde (D) |
| Bra | Bra | giallo / rosso (D) |
| Celle Varazze | Celle Ligure | bianco / blu (D) |
| Chisola | Vinovo | ? → **grigio neutro** finché non verificati |
| Derthona | Tortona | bianco / nero (D) |
| Fezzanese | Portovenere | verde (V) / bianco (D) |
| Gozzano | Gozzano | rosso / blu (V) |
| Imperia | Imperia | nero / azzurro (D) |
| Lascaris | Pianezza | bianco / nero (V) |
| Ligorna | Genova | blu / bianco (D) |
| Millesimo | Millesimo | giallo / rosso (V) |
| Saluzzo | Saluzzo | granata (V) / bianco (D) |
| Sanremese | Sanremo | bianco / azzurro (D) |
| Sestri Levante | Sestri Levante | rosso / blu (V) |
| Valenzana Mado | Valenza | rosso / blu (V) |

Girone completo: 9 gironi da 18, 162 club in tutto.

### Super League — 12 club (colori D, tranne Vaduz V)
Nomi italiani dove la stampa italiana li usa; gli altri come sono.

| Club | Città | Paese del club | Colori |
|---|---|---|---|
| Basilea | Basilea | Svizzera | rosso / blu |
| Grasshopper | Zurigo | Svizzera | blu / bianco |
| Zurigo | Zurigo | Svizzera | bianco / blu |
| Losanna | Losanna | Svizzera | blu / bianco |
| Lugano | Lugano | Svizzera | nero / bianco |
| Lucerna | Lucerna | Svizzera | blu / bianco |
| Servette | Ginevra | Svizzera | granata / bianco |
| Sion | Sion | Svizzera | rosso / bianco |
| San Gallo | San Gallo | Svizzera | verde / bianco |
| Thun | Thun | Svizzera | rosso / bianco |
| Vaduz | Vaduz | **Liechtenstein** | rosso / bianco |
| Young Boys | Berna | Svizzera | giallo / nero |

Il Vaduz è un club del Liechtenstein nel campionato svizzero: in Esplora sta sotto Svizzera ▸ Super League. Neopromosso il Vaduz, retrocesso il Winterthur.

## 2. Zone di classifica — solo i 4 tipi dei requisiti

| Competizione | Promozione | Playoff | Salvezza | Retrocessione |
|---|---|---|---|---|
| Serie A | — | — | — | 18°-20° |
| Serie D, Girone A | 1° | 2°-5° | 13°-16° (playout) | 17°-18° |
| Super League | — | — | 11° (spareggio con la 2ª di Challenge League) | 12° |

Esclusi per decisione (08/12/2026): zone europee, spareggio salvezza della Serie A (solo a pari punti, non è una zona fissa), regola del distacco di 8 punti in Serie D, divisione della Super League in due gruppi.
Le regole di playoff e playout della Serie D vengono dalla stampa, non dal comunicato ufficiale LND.

## 3. Fonte della classifica

- **Fonte**: Wikipedia in italiano, tramite API MediaWiki, per tutte e tre le competizioni. Voci: "Serie A 2026-2027", "Serie D 2026-2027 (gironi A-B-C)" (sezione Girone A), "Super League 2026-2027". Unica fonte lecita trovata che copre anche la Serie D; aggiornata di solito il giorno stesso della giornata.
- **Script** (eseguito sul Mac prima di ogni versione, mai dal telefono): legge la sezione "Classifica"; salva posizione, club, punti, partite, la versione letta (revid) e la sua data; controlla punti = 3 × vittorie + pareggi e il numero di club atteso, altrimenti si ferma (dal 13/12/2026 sono ammesse le sole correzioni dichiarate in `scripts/classifica-voci.json`); abbina i nomi di Wikipedia ai club dell'app con una tabella di corrispondenza (es. "Valenzana" → Valenzana Mado). User-Agent con l'indirizzo del repository pubblico, senza email.
- **Licenza**: CC BY-SA 4.0 **solo sui file JSON della classifica**, tenuti in file separati dai dati inventati (persone, incarichi, fonti finte), che non ricadono sotto quella licenza. Ogni file della classifica riporta fonte, URL, revid, data e licenza.
- **Attribuzione** sotto ogni classifica in Esplora, con link apribile (unica eccezione ai link non apribili, perché la licenza lo richiede):
  > Classifica da Wikipedia, voce "Serie A 2026-2027" (versione del 30/11/2026), licenza CC BY-SA 4.0. Dati rielaborati.
- **Escluse**: Lega Serie A e LND (le condizioni vietano per iscritto la raccolta automatica e il riuso), Tuttocampo (blocca i programmi automatici), Transfermarkt (vieta la raccolta), football-data.org come fonte principale (gratis solo la Serie A).
- **Piano B**: Serie A → football-data.org (piano gratuito, chiave fuori dal repository, attribuzione obbligatoria); Super League → Wikipedia in inglese o tedesco; Serie D → nessuna alternativa automatica lecita: inserimento a mano o permesso scritto di LND.
- **Rischio**: voci scritte da volontari. Lo script controlla i conti; prima di ogni versione serve un controllo a occhio della classifica.

## 4. Ruoli — nessun ruolo nuovo nell'organigramma

### Serie D (Excel del procuratore, 162 club: solo totali)
| Ruolo | Club con il nome compilato | % |
|---|---|---|
| Allenatore prima squadra | 159 | 98% |
| Presidente | 148 | 91% |
| Direttore sportivo | 111 | 69% |
| Allenatore Juniores Nazionale U19 | 75 | 46% |
| Responsabile settore giovanile | 72 | 44% |
| Responsabile scouting | 23 | 14% |

- 588 incarichi compilati su 972. Le righe "Non verificato" (381) e "Fonti discordanti" (3) sono **tutte senza nome**: nel lavoro del procuratore "Non verificato" significa "nome non trovato". Da qui l'ipotesi dei tre stati (nome con attendibilità, Non trovato, Vacante) su D2.
- Ruoli fuori organigramma citati nelle note (righe, su 972): direttore generale o DG 9, direttore tecnico o area tecnica 9 (le due voci possono sovrapporsi), amministratore delegato 2, patron o proprietario 3, co-presidente 2, direttore operativo 1.

### Campione web (12 club, pagine ufficiali pubbliche)
Serie A: Sassuolo, Lecce, Genoa · Serie B: Sampdoria, Palermo, Padova · Serie C: Reggiana, Spezia, Lumezzane · Svizzera: Basilea, Grasshopper, Lugano.

| Ruolo candidato | A | B | C | CH | Esito |
|---|---|---|---|---|---|
| Direttore generale | 2/3 | 1/3 | 1/3 | 0/3 | Non entra |
| Coordinatore settore giovanile | 1/3 | 3/3 | 2/3 | 2/3 | Non entra (vicino alla soglia) |
| Direttore tecnico / area tecnica | 1/3 | 2/3 | 3/3 | 1/3 | Non entra |
| Team manager | 2/3 | 2/3 | 0/3 | 2/3 | Non entra |

Regola: almeno 80% dei club di Serie D (se il ruolo è nell'Excel) **e** almeno 2 club su 3 in ciascun campionato del campione. Nessun candidato la supera.
Squadra giovanile principale: Primavera (Serie A e B; in Serie C gioca nel campionato Primavera 3 o 4: indizio per D5, che resta aperta), U21 (Svizzera).
Limiti: 3 club per campionato sono pochi; 4 siti svizzeri non erano leggibili ("non trovato" non significa "assente").

## 5. Domande per il procuratore (da mandare con la V1)

1. **Ruoli dirigenziali in più**: vuoi vedere, quando c'è, il Direttore generale, l'AD / CEO distinto dal presidente, il direttore operativo? Titoli come "Chief Football Officer" valgono come DS o come ruolo a sé?
2. **Coordinatore del settore giovanile**: ti serve? È il ruolo più vicino a entrare nell'organigramma standard.
3. **Patron e co-presidenti**: vuoi vederli? Se sì, come (accanto al presidente o in una riga a parte)?
4. **Seconde squadre** (es. Juventus Next Gen, Atalanta U23): club a sé o parte del settore giovanile del club madre?
5. **Se non troviamo il nome** di chi ricopre un ruolo, preferisci vedere "Non trovato" in grigio, "Vacante" oppure la riga nascosta?

## 6. v0.3b: club reali di Serie B, C e D (23/12/2026)

Composizione 2026-27 (Wikipedia e stampa sportiva; per Serie C e D due fonti), **confermata** il 23/12: Serie B 20, Serie C 3 × 20, Serie D 9 × 18. I club nuovi (214) stanno in `src/data/demo/club-reali.json`, senza persone e con stemma grigio neutro (colori non verificati). Dieci club già presenti nello Storico sono riusati con lo stesso id.

- **Union Brescia**: club a sé, distinto da `brescia` (Storico). La stampa lo descrive come la continuazione della FeralpiSalò, non del Brescia Calcio.
- **Seconde squadre** (Juventus Next Gen, Atalanta U23, Inter U23, Milan Futuro): club a sé, senza persone (**ipotesi**).
- **Squadra giovanile principale**: Primavera in Serie B; Primavera anche in Serie C (**ipotesi**, D5 aperta).

Zone, confermate come **ipotesi** (comunicati di Lega B e LND non letti):

| Competizione | Promozione | Playoff | Salvezza (playout) | Retrocessione |
|---|---|---|---|---|
| Serie B | 1°-2° | 3°-8° | 16°-17° | 18°-20° |
| Serie C, gironi A-C | 1° | 2°-10° | 16°-19° | 20° |
| Serie D, gironi A-I | 1° | 2°-5° | 13°-16° | 17°-18° |

Restano escluse le regole del distacco di punti e la vincitrice della Coppa di Serie C nei playoff.

**Classifiche**: una voce per girone in `scripts/classifica-voci.json`. Il 23/12 Serie D gironi C e F non superavano i controlli dello script e non hanno un'istantanea: si riprendono con `npm run classifica -- --salta-errori` quando la fonte è corretta. Senza istantanea il girone mostra «Classifica non disponibile» e i suoi club in ordine alfabetico. Serie C girone B è entrata con tre correzioni «conti verificati» (due fonti scritte in `scripts/classifica-voci.json`).

