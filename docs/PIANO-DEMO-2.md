# Piano della Demo 2 — Chi è Chi

Meeting con il procuratore: **sabato 19/12/2026**. Cosa fa ogni versione: `docs/DEMO-SPEC.md`. Regole di lavoro (rami, worktree, merge, repository pubblico): `CLAUDE.md`.
Decisioni del 02-03/12/2026 alla base di questo piano: rilascio a piccoli passi, agenti in parallelo dopo una fase di fondamenta, classifica reale da istantanea, nessuna funzione non approvata, V2 preparata durante l'attesa di R1 ma non pubblicata prima.
Decisioni del committente dell'11/12/2026 (dopo la V1, **R1 ricevuto l'11/12**): D2 chiusa, D1 decisa in parte (ruoli in più «solo se presenti»), **Novità entra in V2**, Rete per persona, barra in basso con due voci (IPOTESI). Branch di integrazione della V2: `demo2/v2`, creato da `main` (`84cb091`).

## Chi fa cosa
- **Agenti**: lavorano da soli, ognuno nel suo worktree e ramo `demo2/<fase>`, con commit e push del ramo.
- **Io (Giorgio)**: confermo i risultati di F0, provo sul telefono a fine versione, do l'ok a merge e pubblicazione, inoltro al procuratore.
- **Procuratore**: prova ogni versione e dà il riscontro. Le fasi segnate 🔒 dipendono da lui.

## Stime
Le ore degli agenti sono **stime dedotte**, non misurate: vanno riviste dopo F1.
| | Agenti (da soli) | Il mio tempo |
|---|---|---|
| V1 | ~1,5 giorni di calendario | ~1 ora (F0 + prova + ok) |
| F3c + V2 (con Novità) | ~1-1,5 giorni di calendario | ~45 minuti (prova + ok) |
| Totale fino al 19/12 | | **~2-2,5 ore**, più l'attesa dei riscontri |

## Calendario (aggiornato l'11/12/2026)
| Quando | Cosa | Dipende da |
|---|---|---|
| 3 – 8/12 | F0 ricerche, fatte e confermate (`docs/F0-RISULTATI.md`) | — |
| mar 8/12 | F1 fondamenta | — |
| mer 9/12 | F2a, F2b, F2c in parallelo | — |
| gio 10/12 | F3 integrazione V1 → provo sul telefono → ok al merge su `main`: **V1 pubblicata** | me |
| ven 11/12 | **V1 al procuratore**, con le 5 domande di `docs/F0-RISULTATI.md`; ✅ **R1 ricevuto l'11/12** (decisioni sopra). Parte A: ramo `demo2/v2` e documenti | procuratore, me |
| 11 – 14/12 | F3c, poi F4 e F5a-e su rami non pubblicati (nessun merge su `main` prima del mio ok) | — |
| lun 14/12 pomeriggio | correzioni da R1, F6 integrazione V2 → provo → ok | me |
| **mar 15/12** | **V2 al procuratore** | me |
| 15 – 17/12 | 🔒 R2 riscontro su V2, **scadenza gio 17/12 sera** | procuratore |
| **ven 18/12** | correzioni da R2, istantanea finale della classifica, ultimo ok e pubblicazione | me |
| sab 19/12 | Meeting (racconto guidato o prova libera: **ancora da decidere**) | — |

## Quali fasi si possono fare in parallelo
| Fase | In parallelo? | Perché |
|---|---|---|
| F0a, F0b, F0c | **Sì** | Ricerche indipendenti, nessun file in comune |
| F1 | No | Tutto il resto dipende dal modello e dall'interfaccia |
| F2a, F2b, F2c | **Sì** | File separati: le rotte, i componenti condivisi e il passaggio "lista → scheda" li fissa F1 |
| F3 | No | Integrazione |
| F3c | No | Tocca la scheda club (file condivisi con V1); precede F4 |
| F4 | No | Contratto della V2 (piccolo), ora anche per Novità |
| F5a, F5b, F5c, F5d, F5e | **Sì** | Logica, dati e tre gruppi di schermate separati; le schermate usano dati di prova finché non arriva F5b |
| F6 | No | Integrazione |

Regola comune: un agente tocca solo i file della sua fase. Se serve cambiare un file condiviso, lo scrive nel resoconto e lo fa l'integrazione.

---

## V1 — Esplora + scheda club

### F0 — Ricerche (3 agenti in parallelo, nessun codice) · ✅ fatta, risultati in `docs/F0-RISULTATI.md`
**F0a Club.** Composizione 2026-27 di Serie A, Serie D Girone A, Super League; zone di classifica di ciascuna (posizioni di promozione, playoff, salvezza/playout, retrocessione).
- Fatto: elenco club e zone con la fonte di ogni dato, da mostrarmi per conferma.

**F0b Ruoli.** Gli Excel si leggono dal repository privato `chi_e_chi_privato`, sottocartella `excel/` (percorso sul Mac in `CLAUDE.local.md`, non versionato). Nel risultato **solo conteggi, nessun nominativo**.
- **Excel di Serie D 2026-27**: ogni club ha 6 righe fisse, quindi la presenza della riga non dice nulla.
  - Per ogni ruolo si contano i club con il ruolo **compilato** (nominativo presente).
  - A parte si riporta quanti di questi sono "Non verificato".
  - Questo Excel non può far emergere ruoli nuovi.
- **Ruoli nuovi**: si cercano solo nel campione web (3 club per ciascun campionato tra Serie A, B, C e Svizzera). I ruoli della rubrica 2022-23 (DG, Coordinatore giovanili) si verificano sul campione, senza aprire la rubrica.
- **Regola per aggiungere un ruolo** (*superata l'11/12/2026 per i ruoli fuori organigramma*: D1 decisa in parte, vedi F3c; resta valida come criterio per eventuali altri ruoli): deve valere **tutto** questo:
  - compilato in almeno l'**80%** dei club di Serie D (se il ruolo esiste nell'Excel);
  - presente in almeno **2 club su 3** in **ciascun** campionato del campione web.
- Fatto:
  - tabella "ruolo → club con il ruolo compilato, di cui Non verificato" per la Serie D;
  - tabella "ruolo → presenza per campionato" per il campione web;
  - ruoli che superano la regola;
  - elenco dei casi rari (patron, co-presidenti, direttore operativo, seconde squadre…) scritti come domande per il procuratore.

**F0c Fonte della classifica.** 2-3 fonti candidate che coprano A, D e Svizzera: condizioni d'uso, robots.txt, attribuzione richiesta, formato, frequenza di aggiornamento. Esclusa a priori ogni fonte che vieta la raccolta automatica (es. Transfermarkt).
- Fatto: proposta di una fonte con i motivi, e un piano B se un campionato non è coperto.

➡ **Io**: confermo club, ruoli e fonte (~20-30 minuti).

### F1 — Fondamenta (1 agente, ramo `demo2/f1-fondamenta`) · ~mezza giornata
- Tolto dalla demo 1 tutto ciò che non serve in V1: recapiti, Chiama, WhatsApp, Aggiungi numero, Recenti, Preferiti, Novità, ricerca a schermo, barra in basso. Restano le parti riutilizzabili (navigazione e "indietro", swipe, Toast, Stemma, logica di ricerca con i suoi test).
- **Modello dati** (i tipi), per V1 e V2:
  - Paese, Competizione (con zone e nome della squadra giovanile), Partecipazione (club + competizione + stagione + girone + classifica);
  - Club, Ruolo (come dato), Persona, Incarico (stagioni, fonte, data di verifica, attendibilità), Carriera da calciatore.
  - Niente tipi per Novità, Proposte o Utenti.
- **Interfaccia del servizio dati V1**: paesi e competizioni, classifica di un girone, scheda club con l'organigramma, fonte di un incarico. Implementazione demo che legge i JSON.
- **Generatore** dei dati finti (ripetibile, seme fisso) e **3 club d'esempio**, uno per competizione. Le **percentuali di compilazione** per competizione e ruolo sono un dato di ingresso del generatore (obiettivi in F2c), e i ruoli senza nome si dividono tra **Non trovato** e **Vacante**.
- **Componenti condivisi**: riga persona, etichetta di attendibilità, pannello Fonte (anche vuoto). Rotte di Esplora e Scheda club con schermate segnaposto. Passaggio "lista → scheda" con l'ordine di classifica.
- `DESIGN.md` aggiornato (via Chiama, Recenti, Aggiungi numero; regola "3 tocchi" riscritta).
- Fatto: `npm test` e `npm run build` verdi; test di coerenza sui 3 club (ogni ruolo dell'organigramma con un nome, Non trovato o Vacante, nessuna persona con due incarichi attuali, ogni incarico con fonte e attendibilità); nel codice nessuna traccia di telefono o email (controllo automatico nei test).

### F2 — In parallelo (3 agenti, 3 worktree) · ~mezza giornata ciascuno
**F2a Esplora** (`demo2/f2a-esplora`)
- Selettori Paese ▸ Competizione ▸ Girone ricordati sul telefono, lista in ordine di classifica con zone, data della classifica, "Girone non incluso", ritorno alla stessa posizione.
- Fatto: test su ordinamento e zone; su 360px di larghezza nessun testo tagliato; funziona con i 3 club di F1.

**F2b Scheda club** (`demo2/f2b-scheda-club`)
- Tab, tutti i ruoli nei tre stati (nome con attendibilità, Non trovato in grigio, Vacante), Scouting "+N", attendibilità, pannello Fonte, swipe e frecce nell'ordine di classifica, indicatore "3 di 18".
- Fatto: test sui tre stati, "+N", fonti discordanti; indietro un passo alla volta; funziona con i 3 club di F1.

**F2c Dati V1** (`demo2/f2c-dati`)
- Script dell'istantanea della classifica da **Wikipedia in italiano** (API MediaWiki), eseguito sul Mac, mai dal telefono (dettagli in `docs/F0-RISULTATI.md` §3):
  - User-Agent con l'indirizzo del repository pubblico, nessuna email;
  - salva posizione, club, punti, partite, revid e data della versione;
  - tabella di corrispondenza tra i nomi di Wikipedia e i club dell'app;
  - file della classifica **separati** dai dati inventati, con fonte, URL, revid e licenza CC BY-SA 4.0;
  - zone: solo i 4 tipi, con le posizioni di `docs/F0-RISULTATI.md` §2.
- Generatore esteso ai 50 club con **buchi realistici**. Obiettivi di compilazione (club con un nome nel ruolo):

  | Ruolo | Serie D (da F0b) | Serie A e Super League (proposta) |
  |---|---|---|
  | Allenatore prima squadra | ~98% | 100% |
  | Presidente / CEO | ~91% | 100% |
  | Direttore sportivo | ~68% | ~95% |
  | Allenatore squadra giovanile principale | ~46% | ~90% |
  | Responsabile settore giovanile | ~44% | ~90% |
  | Scouting (almeno una persona) | ~14% | ~65% |

  I ruoli senza nome sono quasi tutti **Non trovato**; pochi **Vacante** (2-4 in tutto, per esempio un esonero recente). Tra i nomi ci sono Alta e Media, più 1-2 casi di Fonti discordanti.
- Fatto:
  - lo script scrive i JSON della classifica con data, fonte e licenza e si ferma con un messaggio chiaro se la pagina cambia struttura o se i conti non tornano (punti = 3 × vittorie + pareggi, numero di club atteso);
  - verificati i colori del Chisola (altrimenti resta grigio neutro);
  - i test di coerenza passano su 50 club;
  - le percentuali di compilazione generate stanno entro ±5 punti dagli obiettivi (test automatico);
  - i nomi generati non coincidono con l'elenco di esclusione dei dirigenti e allenatori noti.

### F3 — Integrazione V1 (1 agente, ramo `demo2/v1`) · ~1-2 ore
- Unione di F2a, F2b, F2c e degli eventuali cambi ai file condivisi; test e build verdi; push del ramo.
- ➡ **Io**: provo sul telefono in rete locale (~20 minuti), poi ok al merge su `main`, che pubblica.
- ➡ **Io**: mando il link al procuratore, con le 5 domande di `docs/F0-RISULTATI.md` §5.
- **F3b «Cessato e data»** (ramo `demo2/f3b-cessato`, da `demo2/v1`): nella scheda club «Prima: …, fino al…» e «In carica dal…», con dati finti per circa 1 club su 8; il merge in `demo2/v1` dopo la mia prova, niente `main` né pubblicazione senza il mio ok.

### ✅ R1 — Riscontro del procuratore su V1 (ricevuto l'11/12/2026)
Le decisioni che ne derivano sono scritte in `docs/REQUISITI-v2.md` (D1 in parte, D2, D6, Rete, Novità) e in `docs/DEMO-SPEC.md`. Le nuove fasi sono F3c (sotto) e F5e.

### F3c — Scheda club: ruoli in più e squadra di riferimento (1 agente, `demo2/f3c-ruoli-in-piu`, da `demo2/v2`) · ~mezza giornata
Prima di F4, perché cambia la scheda club e il modello dei ruoli.
- **Ruoli «solo se presenti»**: Direttore generale, Amministratore delegato (distinto dal presidente), Direttore operativo; patron e co-presidenti accanto al presidente; nel settore giovanile Coordinatore e Capo scouting. Compaiono solo se la fonte li riporta, con attendibilità e Fonte; senza dato nessuna riga. Nessun altro ruolo fuori organigramma.
- **Squadra di riferimento** del settore giovanile nella scheda club (dettagli in `docs/DEMO-SPEC.md`, *IPOTESI* da confermare).
- **Dati**: il generatore produce questi ruoli solo per alcuni club (non tutti), con fonte e attendibilità; nomi inventati, mai quelli dell'elenco di esclusione. Nessuna seconda squadra nella demo.
- Fatto: test che il ruolo compare solo con dato e che senza dato la riga manca; i ruoli standard restano sempre visibili; nessun ruolo fuori dall'elenco deciso; test di coerenza sui 50 club; `npm test` e `npm run build` verdi; su 360px nessun testo tagliato; push del ramo e resoconto breve.
- ➡ **Io**: provo sul telefono, poi ok al merge in `demo2/v2`. Niente `main` né pubblicazione senza il mio ok.

---

## V2 — Profilo persona, Rete, Confronto, Novità

**Deciso il 03/12**: gli agenti la preparano durante l'attesa di R1, su rami non pubblicati. **Nessun merge su `main` prima di R1 e del mio ok.** Rischio accettato: se R1 cambia il modello, qualcosa va rifatto.

### F4 — Contratto V2 (1 agente, `demo2/f4-contratto-v2`) · ~1 ora
- Interfaccia del servizio dati estesa (profilo, rete, confronto, persone per la scelta della persona, **elenco dei cambi per Novità** con filtri e riepilogo della settimana), con un'implementazione di prova; rotte Profilo, Rete, Confronto e **Novità** con schermate segnaposto; barra in basso a due voci (Esplora, Novità), *IPOTESI*.
- Tipi per Cambio (4 tipi, fonte, data): nuovi in questa fase; niente tipi per Proposte, Seguiti o Utenti.
- Fatto: build verde; le firme sono descritte in poche righe nel resoconto.

### F5 — In parallelo (4 agenti) · ~mezza giornata ciascuno
**F5a Calcolo rete e confronto** (`demo2/f5a-rete`)
- Collegamenti per club e stagione, con il "come" (compagni di squadra, DS e allenatore…); **Rete per persona** (una riga per persona, con club, stagioni e come; ordine: incarico oggi in cima, poi più stagioni in comune; filtro Oggi con un incarico); club e stagioni in comune; conoscenze in comune.
- Fatto: test scritti prima del codice su casi piccoli (catena A-B-C, omonimi distinti, persona senza collegamenti, ordine della Rete); risposta sotto 100 ms su 50 club.

**F5b Dati V2: storico, carriere e trame** (`demo2/f5b-dati`)
- Storico incarichi dal 2016-17, carriere da calciatore dal 1995-96, trame scritte a mano:
  1. ex compagni oggi DS e allenatore dello stesso club;
  2. catena A-B-C per il Confronto;
  3. due omonimi;
  4. un DS italiano in Svizzera ex compagno di un allenatore di Serie A o D, e un allenatore U21 che ha giocato in Italia;
  5. una persona oggi libera con l'ultimo incarico nel 2024-25;
  6. un cambio di ruolo nello stesso club, nello storico.
- **Cambi per Novità**: genera anche i cambi finti dei 4 tipi (nuovo incarico, uscita, ruolo vacante, cambio di ruolo nello stesso club), coerenti con lo storico e con gli incarichi attuali, con fonte e data (giorni fa), distribuiti su più paesi, competizioni, gironi e ruoli perché i filtri abbiano senso; almeno un cambio per una persona con una Rete interessante, per «Chi conosce?».
- Fatto: ogni trama ha un test che la ritrova nei dati; i cambi sono coerenti con lo storico (test) e coprono tutti e 4 i tipi.

**F5c Profilo persona** (`demo2/f5c-profilo`)
- Intestazione, incarico attuale o ultimo, storico, carriera, anteprima della Rete, pannello Fonte, "Confronta con…".
- Fatto: test su "oggi" e "ultimo incarico"; persona senza carriera da calciatore gestita; funziona con l'implementazione di prova di F4.

**F5d Rete e Confronto** (`demo2/f5d-rete-confronto`)
- Rete **per persona** (una riga per persona collegata, ordine e filtro Tutti | Oggi con un incarico come in `docs/DEMO-SPEC.md`), **scelta della persona** (solo persone, non è la Cerca), Confronto.
- Fatto: test sull'ordine delle righe, sul filtro e sul caso "nessun punto in comune"; indietro un passo alla volta.

**F5e Novità** (`demo2/f5e-novita`)
- Schermata Novità: elenco dei cambi con icona, fonte e data; riepilogo della settimana in cima; filtri paese, competizione, girone, ruolo (**senza «solo seguiti»**); «Chi conosce?» che apre la Rete della persona; stati vuoti (filtri senza risultati).
- Fatto: test su filtri, riepilogo e stato vuoto; su 360px nessun testo tagliato; indietro un passo alla volta; funziona con l'implementazione di prova di F4.

### F6 — Integrazione V2 (`demo2/v2`) · ~1-2 ore
- Come F3, includendo F3c e F5e. ➡ **Io**: provo sul telefono (~30 minuti), ok al merge e alla pubblicazione, link al procuratore.

### 🔒 R2 — Riscontro del procuratore su V2

---

## 🔒 Dopo i riscontri
Nessuna di queste funzioni si costruisce senza approvazione (vedi `docs/DEMO-SPEC.md`, "Da decidere dopo il riscontro"): Cerca, Seguiti, Segnala, Da approvare, Utenti, login simulato, vista Per ruolo, filtro vacanti, altre competizioni, altri ruoli fuori organigramma.
Prima del 19/12 restano 1-2 giorni: si sceglie con il procuratore cosa vale la pena aggiungere.

## Prova sul telefono (per ogni versione)
- Mac e telefono sulla stessa Wi-Fi.
- `git switch demo2/v1` (o `demo2/v2`), poi `npm install` e `npm run dev`.
- Sul telefono si apre `http://<IP del Mac>:5173/chi_e_chi/`. L'IP si legge con `ipconfig getifaddr en0`.
