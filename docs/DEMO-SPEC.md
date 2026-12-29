# Specifica della Demo 2 — Chi è Chi

Per il meeting del **19/12/2026**. Cosa e perché: `docs/REQUISITI-v2.md`. Fasi e tempi: `docs/PIANO-DEMO-2.md`. Termini: `CONTEXT.md`. Stile: `DESIGN.md`. Recapiti: `docs/adr/0002`.
La demo 1 (rubrica, Chiama, WhatsApp, Recenti) resta nella storia git (commit `3b63cec`); i suoi dettagli di interazione ancora validi sono riportati in fondo.

La Demo 2 si rilascia **a piccoli passi**: ogni versione viene approvata prima della successiva. Questa spec descrive **solo le versioni decise** (le scelte del committente dell'11/12/2026 sono segnate come tali). Il resto è elencato in "Da decidere dopo il riscontro" e non si costruisce finché non viene approvato.
Le scelte segnate **IPOTESI** dipendono da decisioni ancora aperte nei requisiti: si confermano o si cambiano con il procuratore.

| Versione | Contenuto | Stato |
|---|---|---|
| **V1** | Esplora + scheda club (organigramma, nomi con attendibilità, Vacante, fonte) | Decisa |
| **F3c** | Scheda club: «Ruoli in più», solo se presenti, e squadra di riferimento nel settore giovanile (si aggiunge a V1 e V2) | Decisa l'11/12/2026 |
| **F3d** | Scheda club più pulita: indicatore delle persone in più, attendibilità e link nel pannello Fonte | Decisa il 12/12/2026 |
| **F3e** | Niente «Non trovato»: un ruolo senza dati non compare. Patron e Co-presidente ruoli propri | Decisa il 12/12/2026 |
| **V2** | Profilo persona, Rete, Confronto, **Novità**, barra in basso (Esplora · Novità) | Decisa; si prepara durante l'attesa del riscontro su V1, si pubblica solo dopo |
| Dopo | Vedi "Da decidere dopo il riscontro" | Da decidere |

Ancora aperto (non decidere): se il 19/12 la demo sarà un **racconto guidato** o una **prova libera**.

## Consegna (tutte le versioni)
- Web app mobile su **GitHub Pages**, link mandato su WhatsApp. Da PC: colonna larga quanto un telefono, centrata.
- Nessun nome dell'app a schermo (solo logo astratto), **nessuna etichetta "DEMO"**, nessuna pagina privacy (scelta del committente).
- Nessun login: nelle versioni decise tutti vedono le stesse cose.
- Installazione sulla schermata Home e funzionamento offline: rimandati.

## Dati
- **Club veri** della stagione 2026-27, composizione verificata sul web e confermata prima dell'uso. Stemmi segnaposto (iniziali nei colori sociali), mai loghi ufficiali.
- **Classifica reale** (posizione, punti, partite giocate): **istantanea** presa da **Wikipedia in italiano** da uno script, rilanciato prima di ogni versione. Il telefono non chiama mai la fonte. Se la voce ha un errore noto, la correzione si **dichiara** in `scripts/classifica-voci.json` con il suo motivo, vale solo finché la voce riporta quel numero e resta scritta nel file della classifica (deciso il 13/12/2026: Sion, 30 punti invece di 29). Dal 23/12/2026 ogni correzione nuova vuole **due fonti** di domini diversi, lette a mano; la forma «conti verificati» (punti, posizione e giocate confermati, sbagliate solo vittorie, pareggi o sconfitte) salta il controllo dei punti per quella sola riga. Una fonte migliore è da cercare. Dettagli e piano B: `docs/F0-RISULTATI.md`.
- I file della classifica sono sotto **CC BY-SA 4.0** e stanno **separati** dai dati inventati (persone, incarichi, fonti finte), che non ricadono sotto quella licenza.
- **Persone inventate**. **Fonti e link inventati**, non apribili: al loro posto il pannello Fonte dice «Link disponibile con i dati reali». Con i dati demo l'unico link apribile è l'attribuzione della classifica, vera (lo chiede la licenza).
- Ogni Incarico ha stagioni, **fonte**, **data di verifica** e **attendibilità**, visibili a tutti.
- **Buchi realistici**: in Serie D molti ruoli restano senza nome, con percentuali vicine all'Excel del procuratore (vedi piano, F2c); in Serie A e Super League i buchi sono meno.
- `inizio` e `fine` degli incarichi e `dal` dei ruoli vacanti sono date fisse, **contate dalla data di riferimento dei dati** (`dataRiferimento()`). Solo le date di **verifica** restano «giorni fa» rispetto all'apertura, così la demo appare sempre aggiornata. La classifica mostra la sua data vera ("Classifica al 07/12").
- **Nessun recapito**.

### Club per versione
| | Competizioni | Club |
|---|---|---|
| V1 | Serie A (girone unico), Serie D **Girone A**, Super League (elenco in `docs/F0-RISULTATI.md`) | 20 + 18 + 12 = **50** |
| Dopo | Serie B, un girone di Serie C (completo), Challenge League, altri gironi | Da decidere dopo il riscontro |

I gironi non inclusi si vedono come "Girone non incluso".
Nomi svizzeri in italiano dove la stampa italiana li usa (Basilea, Zurigo, Losanna, Lucerna, San Gallo). Il Vaduz è un club del Liechtenstein: compare sotto Svizzera ▸ Super League. Colori non verificati: grigio neutro.

### Campionati esteri (v0.3b)
Otto campionati di massima serie chiesti dal procuratore, con i 142 club della stagione 2026-27 (elenco confermato il 29/12/2026): **senza persone e senza classifica**, stemmi segnaposto, per poterli popolare con l'import.

| Paese, nell'ordine dell'elenco di Europa | Competizione | Club |
|---|---|---|
| Germania | Bundesliga | 18 |
| Inghilterra | Premier League | 20 |
| Spagna | LaLiga | 20 |
| Francia | Ligue 1 | 18 |
| Paesi Bassi | Eredivisie | 18 |
| Belgio | Pro League | 18 |
| Portogallo | Primeira Liga | 18 |
| Austria | Bundesliga | 12 |

- Vengono dopo Italia e Svizzera. Un solo livello per paese, senza gironi né zone.
- Il Monaco gioca in Ligue 1 ma ha sede nel Principato di Monaco, che come il Liechtenstein non ha una riga sua.
- Nell'import la colonna Competizione accetta «Bundesliga (Germania)» e «Bundesliga (Austria)», come il menu dei modelli.
- **Squadra giovanile principale: U19 per tutti (IPOTESI)**. Squadre seguite ordinate da U23 a U13 (**IPOTESI**).

## Organigramma
Uguale per tutti i club; a schermo compaiono solo i ruoli con un nome o «Vacante» (F3e).

| Prima squadra | Settore giovanile |
|---|---|
| Presidente | Responsabile settore giovanile |
| Direttore sportivo | Scouting (0…N) |
| Scouting (0…N) | Allenatore {squadra giovanile principale} |
| Allenatore prima squadra | |

- **Squadra giovanile principale**: *Primavera* (Serie A, B), *Juniores Nazionale U19* (Serie D), *U21* (Svizzera), *U19* (altri campionati esteri, *IPOTESI*); Serie C *IPOTESI* (D5 aperta, non serve in V1).
- **Ruoli in più** (D1 decisa in parte, deciso dal committente l'11/12/2026; sostituisce la regola F0b del «quasi tutti i club»): si mostrano **solo quando la fonte li riporta**, nelle sezioni indicate sotto (fase F3c). Prima squadra: **Direttore generale**, **Amministratore delegato** (se distinto dal presidente), **Direttore operativo**; **Co-presidente** e **Patron**, ruoli propri nella riga del Presidente (F3e). Settore giovanile: **Coordinatore** e **Capo scouting**. L'elenco si è allargato in v0.3b (punto seguente).
- **Ruoli per Italia ed estero** (v0.3b, richiesta del procuratore del 29/12/2026): 31 ruoli in tutto, 16 in più dei precedenti. Fuori dalle quattro righe qui sopra e dalle altre già standard, compaiono **solo se c'è una persona**. In ordine:
  - **Prima squadra:** Presidente, Co-presidente, Patron, Direttore generale, Amministratore delegato, Direttore operativo, Direttore area tecnica, Direttore tecnico, Direttore sportivo, Vice direttore sportivo, Responsabile scouting prima squadra, Capo scouting internazionale, Responsabile scouting area Italia, Scout area Italia, Scout internazionale, Scouting, Responsabile sviluppo calciatori, Allenatore prima squadra, Collaboratore tecnico, Club Manager.
  - **Settore giovanile:** Direttore Academy, Direttore sportivo Academy, Responsabile settore giovanile, Vice responsabile settore giovanile, Coordinatore settore giovanile, Coordinatore scouting giovanile, Capo scouting, Responsabile scouting giovanile area Italia, Scouting, Allenatore principale, Allenatore altra squadra.
  - I ruoli nuovi ammettono più persone (tranne Club Manager); quelli di prima restano come erano. «Squadra seguita» anche per Coordinatore scouting giovanile e Responsabile scouting giovanile area Italia. I tre ruoli «area Italia» hanno l'area predefinita «Italia».
- **Seconde squadre**: fanno parte del settore giovanile del club principale (deciso l'11/12/2026). Nella demo non ce ne sono.
- Ruoli ed etichette stanno nei dati, per paese e competizione: aggiungerne uno dopo la risposta del procuratore non richiede di cambiare le schermate.

---

## V1 — Esplora + scheda club

### Navigazione
- L'app si apre su **Esplora**. In V1 **non c'è la barra in basso** (avrebbe una sola voce): arriva con la V2, quando le sezioni sono due (Esplora e Novità).

### Esplora
- Selettori fissi in alto: prima riga **Italia · Europa**; in Italia **Competizione ▸ Girone** (il girone solo dove esiste). Sostituisce la riga dei paesi, illeggibile con dieci voci (v0.3b, 29/12/2026).
- **Europa** raccoglie ogni paese che non è l'Italia, Svizzera compresa: il raggruppamento si ricava nella schermata, non sta nei dati.
  - **Elenco dei campionati**: una riga per competizione, nell'ordine dei paesi: paese in evidenza, sotto nome e numero di club («Bundesliga · 18 club»). Nessuna bandiera o logo.
  - **Campionato aperto**: i club al posto dell'elenco e, fissa sotto la prima riga, «‹ Campionati» con «Germania · Bundesliga». Toccarla, o toccare di nuovo «Europa», riporta all'elenco; lo stesso fa il tasto **Indietro** del telefono e del browser, senza uscire da Esplora.
  - **3 tocchi**: Europa, campionato, club.
- **Memoria**: l'ultima voce tra Italia ed Europa e l'ultimo campionato aperto (o l'elenco, se si era lì). Chi aveva scelto un paese estero con i selettori di prima lo ritrova aperto dentro Europa.
- Club come card compatte **in ordine di classifica**: posizione, stemma, nome, città (**solo in Serie D e fuori dall'Italia**, v0.3b), punti, striscia colorata della **zona**: **solo i 4 tipi** promozione, playoff, salvezza, retrocessione (posizioni per competizione in `docs/F0-RISULTATI.md`, salvate nei dati). Niente zone europee, niente divisione in gruppi, niente regola del distacco.
- Girone incluso, o campionato a girone unico, ma **senza classifica**: al posto della data la riga «Classifica non disponibile», e i club della stagione in **ordine alfabetico**, senza posizione, punti né zona. Il girone non incluso resta com'è.
- Sotto i selettori, la data della classifica ("Classifica al 07/12"). Sotto la classifica, l'**attribuzione**: "Classifica da Wikipedia, voce … (versione del …), licenza CC BY-SA 4.0. Dati rielaborati.", con link apribile alla versione della voce e alla licenza.
- Un tocco su una card apre la scheda club.

### Scheda club
- Intestazione: frecce ‹ ›, stemma, nome, competizione e girone, **posizione e punti**, "Aggiornato N giorni fa" (la verifica più recente tra i suoi incarichi).
- Tab **Prima squadra | Settore giovanile**, cambiabili solo toccandole.
- **Solo i ruoli con un dato** (F3e, deciso il 12/12/2026; sostituisce la D2 dell'11/12). Vale per tutti i ruoli, standard e in più, in uno di due stati:
  1. **Nome**: l'attendibilità (Alta o Media) si legge nel pannello Fonte. Caso particolare: **Fonti discordanti**, con i due nominativi in sospeso e l'etichetta in riga.
  2. **Vacante**: il ruolo è certamente scoperto (es. esonero o dimissioni senza sostituto), con la sua fonte.
- Un ruolo senza incarichi in corso e non Vacante **non compare**: «Non trovato» non esiste più. Vale anche se resta solo chi l'ha lasciato (incarico concluso). Le due tab ci sono sempre; una tab senza ruoli mostra la riga grigia «Nessun dato per questa sezione» (deciso il 12/12/2026).
- **Chi ha lasciato il ruolo** (F3b, solo nella scheda club): se nella stagione corrente c'è un **incarico concluso** (con la data di fine), sotto il ruolo compare la riga secondaria «Prima: Nome Cognome, fino al GG/MM/AAAA». Sta sotto il titolare attuale o sotto «Vacante»; toccandola si apre il pannello **Fonte** dell'incarico concluso. Se il titolare attuale è in carica da una data della stagione corrente, sotto il suo nome c'è «In carica dal GG/MM/AAAA». Senza ex titolare e senza data nessuna riga in più. Il profilo persona (storico completo) resta V2.
- **Persone in più nella stessa riga** (F3d, F3e: co-presidenti e patron nella riga del Presidente, Scouting, allenatori delle altre squadre giovanili): **una riga sola** con il titolare (o la prima persona) e accanto un **indicatore** con l'icona «persone» e il numero delle altre («+2»), con area di tocco di almeno 44px. Toccando l'indicatore si apre dal basso l'elenco completo, ogni persona con l'etichetta del suo ruolo e l'eventuale squadra seguita; nell'elenco il tocco fa quello che fa nella scheda.
- **Attendibilità** (D2, rivista con F3d): nessuna etichetta Alta o Media in riga. In riga restano **Vacante** e **Fonti discordanti**. «Non verificato» non compare: senza nome il ruolo non c'è.
- **Il tocco** (V2): su un **nome** si apre il **Profilo persona** (in V1 apriva la fonte); su **Vacante**, **Fonti discordanti** e «Prima: …» si apre il pannello **Fonte**. Il pannello Fonte ha: nome della fonte, data di verifica, attendibilità con una frase che la spiega e, se la fonte ha un indirizzo web http(s) vero, il link **«Apri articolo»** (nuova scheda, `rel="noopener noreferrer"`). Gli indirizzi dei dati demo sono inventati: «Link disponibile con i dati reali», non cliccabile. Mai recapiti di persone.
- Swipe orizzontale o frecce ‹ › per il club successivo o precedente **nell'ordine di classifica** del girone di provenienza.
- **Ruoli in più** (F3c, D1 decisa in parte; ipotesi di schermata confermate l'11/12/2026). Seguono la regola di tutti: senza dato **nessuna riga**; con dato, nome, attendibilità e Fonte come gli altri. L'elenco completo, con i ruoli di v0.3b, è in «Organigramma».
  1. **Prima squadra**, dopo «Presidente»: «Direttore generale», «Amministratore delegato / CEO», «Direttore operativo». L'etichetta «Presidente / CEO» diventa **«Presidente»** (il CEO ha la sua riga).
  2. **Co-presidente** e **Patron** sono **ruoli propri** (F3e), con il loro nome come etichetta, e stanno nella parte «+N» del **Presidente**: in riga solo il Presidente, nell'elenco gli altri, ciascuno con la sua etichetta (prima i Co-presidenti, poi il Patron). Se il Presidente manca, la riga mostra il ruolo vero («Co-presidente» o «Patron»), mai «Presidente»; se il Presidente è Vacante, la riga resta «Presidente · Vacante» con gli altri nel «+N». Nei dati: `inRigaDi` sul ruolo.
  3. **Settore giovanile**, dopo «Responsabile settore giovanile»: «Coordinatore settore giovanile» e «Capo scouting». La riga «Scouting» resta com'è.
  4. **Squadra di riferimento** nel settore giovanile. Non è la squadra giovanile principale: sono due cose.
     - Accanto a ogni **scout** del settore giovanile (e al Capo scouting, se ne ha una) compare in testo secondario la **squadra che segue** (per esempio «U17»), in riga per il primo e nell'elenco per gli altri.
     - Sotto l'allenatore della squadra giovanile principale, solo se presenti, gli **allenatori delle altre squadre giovanili**: una riga con l'indicatore; nell'elenco ciascuno con la sua squadra («U17», «U16»).
     - L'elenco delle squadre giovanili possibili è un **dato per competizione** in `struttura.json` (Serie A: Primavera, U18, U17, U16, U15; Serie D: Juniores Nazionale U19 e poche categorie regionali; Super League: U21, U19, U18, U17, U16), non scritto nelle schermate.
  - **Dettagli**: dentro un ruolo viene prima chi non ha una squadra seguita; poi le squadre giovanili nell'ordine di `squadreGiovanili` in `struttura.json` (U18, U17, U16…). La qualifica sull'incarico serve **solo** per la squadra seguita (scout e allenatori giovanili). Un ruolo di cui resta soltanto chi l'ha lasciato (incarico concluso), senza Vacante, non compare.
  5. I ruoli in più **entrano nel Confronto tra persone** (deciso il 13/12/2026): club e stagioni in comune con i rispettivi ruoli, anche Direttore generale, Amministratore delegato, Direttore operativo, Patron, Co-presidente, Coordinatore e Capo scouting. `REQUISITI-v2.md` §3.2 parla del confronto tra **club** e non cambia. Possono avere «Prima: …, fino al…» come gli altri (nell'elenco, per chi sta nel «+N»).

### Riga persona
Ruolo sopra (1 riga, con i puntini se lungo), nome sotto (fino a 2 righe, mai tagliato); l'etichetta solo per «Fonti discordanti». Accanto alla riga, se ci sono altre persone, l'indicatore. Nessun tasto di contatto. Il tocco sul nome apre il Profilo persona (in V1 il pannello Fonte); Vacante, Fonti discordanti e «Prima: …» aprono il pannello Fonte. Accanto al nome può comparire la **squadra seguita**, piccola e secondaria («· U17»). Sotto la riga possono comparire «In carica dal GG/MM/AAAA» (dentro la riga) e, come riga a parte, «Prima: Nome Cognome, fino al GG/MM/AAAA».

**Campi di v0.3b** (scheda club e profilo), solo per chi li ha; le righe senza non cambiano altezza:
- sotto il nome, piccola, la **qualifica ufficiale** come la scrive il club, solo se non ripete il nome del nostro ruolo o una delle sue etichette («Responsabile SG», «Allenatore 1ª squadra»);
- «**Segue:** Italia, Spagna»: le aree geografiche (per i ruoli «area Italia», se non sono scritte, «Italia»);
- «**Risponde a:** Nome Cognome»: si tocca, e apre il profilo, solo se nel club è in carica **una sola** persona con quel nome; altrimenti è testo.

Il pannello **Fonte** mostra la qualifica ufficiale e la data di verifica della fonte (non il giorno dell'approvazione).

---

## V2 — Profilo persona, Rete, Confronto, Novità

### Navigazione (V2)
- **Barra in basso con due voci: Esplora e Novità** — *IPOTESI*, da confermare con il procuratore. **Cerca e Seguiti restano fuori** (vedi "Da decidere dopo il riscontro").
- Profilo, Rete e Confronto si aprono da Esplora (scheda club) e da Novità, non hanno una voce nella barra.
- **Dove si vede la barra** (scelto in F4, *IPOTESI*): solo in **Esplora** e **Novità**. Scheda club, Profilo, Rete e Confronto sono schermate interne, con ‹ Indietro e senza barra: più spazio ai nomi (`DESIGN.md`). Voce scelta in `accent`.
- **Indietro**: da Novità si torna a Esplora; toccare «Esplora» nella barra fa lo stesso passo, senza allungare la cronologia.
- Rotte: `/novita`, `/persona/:id`, `/persona/:id/rete`, `/confronto/:id` (scelta della seconda persona), `/confronto/:id/:altra`.

### Contratto dati (F4)
Il servizio dati (`src/data/DataService.ts`) calcola, le schermate chiedono:
- `dataRiferimento()`: «oggi» della demo è la data dell'istantanea della classifica più recente, non quella del telefono (*IPOTESI*).
- `novita(filtri)`, `riepilogoSettimana(filtri)`, `opzioniNovita(filtri)`: filtri per paese, competizione, girone, ruolo. Calcolo in `src/domain/novita.ts`.
- `profilo(id)`, `cercaPersone(testo, {escludi})`, `grafoRete(id)`, `rete(id, 'tutti' | 'oggi')`, `confronto(a, b)`. Rete e confronto in `src/domain/rete.ts` (versione minima, la completa F5a).

Regole dei Cambi (decise il 13/12/2026):
- I Cambi non si salvano: incarico con `inizio` = nuovo incarico; con `fine` = uscita; ruolo vacante = vacante.
- Fine di un ruolo e inizio di un altro, stessa persona e stesso club, entro **30 giorni** = un solo **cambio di ruolo**.
- Data di un vacante: nei dati finti c'è **sempre** `dal` (lo scrive F5b). Come ripiego, se manca: l'ultima uscita da quel ruolo, altrimenti la verifica (non oltre «oggi»).
- Uscita e vacante dello stesso giorno sono **due** cambi.
- Solo la **stagione corrente** e nessuna data futura. Il riepilogo conta gli ultimi 7 giorni, con gli stessi filtri (*IPOTESI*).
- Il paese di un cambio è quello della competizione (il Vaduz sta sotto la Svizzera).

### Profilo persona
- Si apre toccando un nome nella scheda club (e nella Rete).
- Intestazione: nome, "Oggi: DS · Novara" oppure "Ultimo incarico: Allenatore · Trento (2024-25)", link professionali (inventati).
- Sezioni, in quest'ordine:
  1. **Incarico attuale**;
  2. **Storico** da dirigente/allenatore: club, ruolo, stagioni;
  3. **Carriera da calciatore**, se c'è: club e stagioni;
  4. **Rete**: "34 persone collegate" con 3 nomi in anteprima → apre la Rete;
  5. **Confronta con…** → scelta della seconda persona → Confronto.
- Ogni voce ha la sua attendibilità; toccandola si apre il pannello Fonte.
- I club dello storico che non sono nella demo si vedono come testo, non toccabili.

### Rete
Mostrata **per persona** (deciso dal committente l'11/12/2026, **punto di partenza da rivalutare** dopo il riscontro).
- **Una riga per persona collegata** a quella del profilo (stesso club, stessa stagione, qualunque ruolo).
- **Ordine**: in cima chi ha un **incarico oggi**; poi chi ha **più stagioni in comune**.
- Sotto il nome: **club, stagioni e come si sono conosciuti**, un club per riga: «Chievo 2010-11» e sotto «Compagni di squadra»; «Novara 2022-23» e sotto «Entrambi: Scouting» oppure, se i ruoli sono diversi, ogni ruolo accanto al cognome di chi lo aveva («Rossi: Direttore sportivo», «Bianchi: Allenatore prima squadra»; nome intero se i cognomi coincidono). Mai «lui / l'altro».
- Filtro in alto **Tutti | Oggi con un incarico**.
- Un tocco su una persona apre il suo profilo.

### Confronto tra due persone
- La seconda persona si indica con la **scelta della persona**: un campo che trova **solo persone** per nome e cognome (tollera un errore di battitura). Non è la Cerca: niente club, niente filtri, nessuna voce nella navigazione.
- **Club e stagioni in comune**, con i rispettivi ruoli.
- **Conoscenze in comune**: persone collegate a entrambe, con come conoscono l'una e l'altra.
- Se non c'è nulla: "Nessun punto in comune: nessun club e nessuna conoscenza in comune."

### Dati in più per V2
- Storico degli incarichi dal 2016-17 e carriere da calciatore dal 1995-96.
- Carriere costruite apposta per far emergere la rete (le "trame" sono nel piano, fase F5b), compresi due omonimi e collegamenti con la Svizzera.
- **Cambi finti** per Novità (fase F5b), coerenti con lo storico, con fonte e data: N giorni prima della **data di riferimento dei dati** (`dataRiferimento()`).

### Novità
Passa da "Da decidere dopo il riscontro" alla V2 (deciso dal committente l'11/12/2026). Seconda voce della barra in basso.
- **Elenco dei cambi** dal più recente, ognuno con icona, persona, ruolo, club, **fonte e data**. Quattro tipi: **nuovo incarico**, **uscita**, **ruolo vacante**, **cambio di ruolo nello stesso club**.
- **Riepilogo della settimana** in cima, **per tipo** di cambio (es. "2 nuovi incarichi, 1 uscita, 3 ruoli vacanti"); con il filtro Ruolo i conteggi sono di quel ruolo.
- **Filtri**: paese, competizione, girone, ruolo. **Niente «solo seguiti»**: Seguiti non c'è. Nel solo filtro Ruolo il ruolo «Allenatore squadra giovanile» si chiama «Allenatore altre squadre giovanili», per non confonderlo con quello della squadra giovanile principale.
- **«Chi conosce?»** su un cambio apre la **Rete della persona** (vedi sopra).
- Un tocco sulla persona apre il Profilo; un tocco sul club apre la scheda club (se è nella demo).

---

## Da decidere dopo il riscontro del procuratore
Non si costruiscono finché non vengono approvati.
- Barra in basso con più di due voci (Cerca, Seguiti).
- **Cerca** (club, persone attuali e dello storico, filtri ruolo, paese, competizione, ex calciatore).
- **Seguiti** e tasto Segui.
- **Segnala**, coda **Da approvare**, **Utenti**, login simulato (Admin / Collaboratore).
- Vista **Per ruolo** ("tutti i DS della Serie C") e filtro **ruoli vacanti** in Esplora.
- Altre competizioni e gironi (Serie B, Serie C, Challenge League…).
- Altri ruoli fuori organigramma oltre a quelli decisi (D1).

## Dettagli di interazione (dalla demo 1, ancora validi)

### Navigazione e "indietro"
- Freccia ‹ dell'app, tasto Indietro di Android e swipe dal bordo su iPhone fanno la stessa cosa, **un passo alla volta**: prima chiudono il pannello aperto, poi tornano alla schermata precedente. Il tasto Indietro non fa mai uscire dall'app per sbaglio.
- Nella scheda club lo swipe che parte dal bordo (primi ~24px) è "indietro"; quello che parte dal centro cambia club.
- Tornando a Esplora: **stessa posizione e stessi selettori**. Se nella scheda si è sfogliato fino a un altro club, la lista si sposta su quel club e lo evidenzia per un attimo.
- Scheda club: indicatore "3 di 18 · Serie D Girone A" tra le frecce ‹ ›. La prima volta la scheda accenna uno scivolamento laterale, poi mai più.
- Esplora: i selettori restano fissi in alto; logo e spazio sopra spariscono scorrendo.

### Stati e contenuti
- Stati vuoti con icona sobria e una riga che spiega cosa succede.
- Nomi lunghi: a capo fino a 2 righe, mai tagliati; il ruolo su 1 riga con i puntini.

### Movimento e accessibilità
- Animazioni sobrie e rapide (150-250ms): le schermate entrano da destra, i pannelli salgono dal basso, lo swipe segue il dito. Ridotte al minimo se il telefono chiede meno movimento.
- Il testo segue la dimensione dei caratteri del telefono fino a circa +30%.

## Tecnologia (base per l'app vera)
- React + TypeScript + Vite, HashRouter. Pubblicazione su GitHub Pages da `main`, solo con ok esplicito.
- **Servizio dati**: le schermate chiedono club, classifica, organigramma (V1), profilo, rete, confronto, novità (V2). Nella demo l'implementazione legge i file JSON e calcola la rete in memoria; nell'app vera chiamerà il backend (stack da decidere, D3) senza toccare le schermate.
- **Dati**: un generatore ripetibile (seme fisso) crea persone e incarichi finti; uno script separato salva l'istantanea della classifica reale. Entrambi producono file JSON dentro l'app.

## Limiti noti della demo
- La classifica è ferma alla data dell'istantanea.
- Il collegamento è per **stagione** (N1): risultano collegate anche due persone che nella stessa stagione non si sono incrociate (es. allenatore esonerato a ottobre e il suo sostituto).

## Da verificare prima di pubblicare
- Repository pubblico: solo codice, dati finti e spec. Nessun materiale del procuratore (vedi `CLAUDE.md`).
- Condizioni d'uso della fonte della classifica rispettate (attribuzione se richiesta).
- Il nome del repository decide l'indirizzo (`…github.io/chi_e_chi/`) e deve coincidere con `base` in `vite.config.ts`.
