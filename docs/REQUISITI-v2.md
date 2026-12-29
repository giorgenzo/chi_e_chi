# Requisiti v2 — Chi è Chi

Fonti: feedback del procuratore del 30/11/2026 (messaggio scritto, vocale, due Excel, vedi `docs/fonti/feedback-2026-11-30.md`) e sessione di domande del 01/12/2026.
Termini: vedi `CONTEXT.md`. Decisioni difficili da cambiare: `docs/adr/`.

Legenda stato: **DECISO** · **APERTO** (da decidere, con il momento in cui si decide) · **IPOTESI** (scelta presa per mancata risposta, da confermare).

---

## 1. Visione

Un **"Transfermarkt dei dirigenti"**: semplice, intuitivo, sempre aggiornato. Dice **chi ricopre ogni ruolo** in ogni club, **da dove viene** (storico e carriera da calciatore) e **con chi ha lavorato o giocato** (rete).
Si parte dall'Italia (Serie A, B, C, D) con una struttura che permette di aggiungere i campionati esteri **senza riprogettare**.

## 2. Utenti e prodotto — DECISO

| # | Requisito |
|---|---|
| U1 | Prima strumento del **team del procuratore** (lui + collaboratori), costruito già pronto a diventare un **prodotto per altri procuratori**. |
| U2 | **Account personali su invito**: l'admin invita via email; ogni utente ha il suo accesso, revocabile singolarmente. |
| U3 | Due livelli: **Admin** (approva cambi, gestisce utenti) e **Collaboratore** (consulta, segue, segnala). |
| U4 | **Nessun recapito** nell'app: niente telefoni né email, né personali né del club. Spariscono Chiama, WhatsApp, Aggiungi numero, Recenti, Salva nei contatti (vedi ADR 0002). |
| U5 | Ammessi solo link a **profili professionali pubblici** (LinkedIn, pagine ufficiali di club/federazioni). Niente social personali. |

**Aperto per la v0.3**

| # | Requisito | Stato |
|---|---|---|
| U6 | Una credenziale funziona su **un solo telefono**; più telefoni si ottengono con **pacchetti**. Da progettare con il login vero. | APERTO (v0.3) |

## 3. Struttura dei dati

### 3.1 Geografia e competizioni — DECISO
- Gerarchia: **Paese → Competizione → Stagione → Girone (se c'è) → Club**.
- Un club appartiene a una competizione **per stagione** (promozioni e retrocessioni non rompono lo storico).
- Ruoli ed etichette delle squadre giovanili **adattabili per paese e competizione**.

### 3.2 Organigramma standard — DECISO (salvo 3.3)
Uguale per tutti i club; a schermo solo i ruoli con un nome o vacanti (3.5).

| Prima squadra | Settore giovanile |
|---|---|
| Presidente | Responsabile settore giovanile |
| Direttore sportivo | Scouting (0…N persone) |
| Scouting (0…N persone) | Allenatore squadra giovanile principale |
| Allenatore prima squadra | |

- **Scouting** è un ruolo con più persone: nella scheda si vede la prima, con un indicatore «persone» e il numero delle altre, che apre l'elenco (deciso il 12/12/2026).
- **Squadra giovanile principale**: stesso ruolo, nome a schermo per competizione — *Primavera* (Serie A, B), *Juniores Nazionale U19* (Serie D), *U21* (Svizzera); Serie C **da verificare** club per club (in v0.3b si usa *Primavera* come **IPOTESI**, scelta il 23/12/2026).
- Il confronto tra club si fa **solo** sui ruoli standard.
- **Seconde squadre** (es. Milan Futuro): fanno parte del **settore giovanile del club principale** (deciso dal committente l'11/12/2026). Nella Demo 2 non ce ne sono.
  - In v0.3b le quattro seconde squadre della stagione sono nei gironi e in classifica come club a sé, senza persone (**IPOTESI**): il legame col club principale si decide prima dell'import.

### 3.3 Ruoli fuori organigramma — DECISO IN PARTE (D1)
Deciso dal committente l'11/12/2026. Si mostrano, **solo quando la fonte li riporta**:
- in prima squadra: **Direttore generale**, **Amministratore delegato** (se distinto dal presidente), **Direttore operativo**; **patron** e **co-presidenti**, ruoli propri nella riga del presidente;
- nel settore giovanile: **Coordinatore** e **Capo scouting**.

**Estensione del 29/12/2026 (richiesta del procuratore, v0.3b)**: entrano anche l'area tecnica (prima esclusa) e gli altri ruoli per Italia ed estero, 31 in tutto (elenco in `DEMO-SPEC.md`, «Organigramma»), sempre visibili solo se c'è una persona. Per ogni incarico si possono indicare **qualifica ufficiale**, **area geografica** e **responsabile diretto**. **Ancora aperto**: il nome della sezione ("Altri dirigenti" è provvisorio).

### 3.4 Incarico — DECISO
Ogni incarico (persona + ruolo + club) ha:
- **stagione/i**, con data di inizio e fine **solo se la fonte la riporta**;
- **fonte** (link), **data di verifica**, **attendibilità**: *Alta* (fonte ufficiale) · *Media* (fonte secondaria identificabile) · *Non verificato* · *Fonti discordanti* — stessa scala dell'Excel del procuratore.
- Fonte, data e attendibilità sono **visibili a tutti gli utenti**.

### 3.5 Ruoli non verificati o vuoti — DECISO (D2)
Deciso dal committente il 12/12/2026 (sostituisce la scelta dell'11/12). Un ruolo compare in uno di **due stati**:
1. **nome con attendibilità** (Alta, Media; con Fonti discordanti i due nominativi in sospeso);
2. **Vacante**: il ruolo è certamente scoperto, con la sua fonte.

Un ruolo di cui le fonti non dicono chi lo ricopre **non compare**.

Nell'Excel di Serie D i ruoli senza nome verificato sono circa 4 su 10.

## 4. Profilo persona — DECISO
Toccando un nome si apre il profilo con:
1. **Incarico attuale** (o "Ultimo incarico: … (2024-25)" se oggi è libero).
2. **Storico da dirigente/allenatore**: club, ruolo, stagioni.
3. **Carriera da calciatore**, se c'è: club e stagioni.
4. **Rete** (vedi 5) e link ai profili professionali.
Ogni voce mostra la sua fonte.

## 5. Networking

| # | Requisito | Stato |
|---|---|---|
| N1 | Due persone sono **collegate** se sono state nello **stesso club nella stessa stagione**, in qualunque ruolo (dirigente, allenatore, calciatore). Il collegamento dice come (es. "compagni al Chievo 2010-11", "DS e allenatore al Bari 2022-23"). | DECISO |
| N2 | **Rete di una persona**: nel profilo, **una riga per persona collegata**; in cima chi ha un incarico oggi, poi chi ha più stagioni in comune; sotto ogni nome, club, stagioni e come si sono conosciuti. Filtro **Tutti / Oggi con un incarico**. Decisa l'11/12/2026 come **punto di partenza da rivalutare** (sostituisce il raggruppamento per club e stagione). | DECISO (da rivalutare) |
| N3 | **Confronto tra due persone**: club, stagioni e conoscenze in comune. | IPOTESI (demo 19/12) |
| N4 | **"Come arrivo a X"**: dalle persone che il team conosce al DS cercato, percorso più corto. Richiede di salvare le conoscenze del team. | IPOTESI (versione vera) |
| N5 | **Mappa visiva** della rete. | IPOTESI (versione PC) |
| N6 | Architettura a **grafo** (persone, club, stagioni come nodi). Tecnologia da scegliere in sviluppo. | DECISO (scelta tecnica APERTA) |
| N7 | AI/ML per: (1) **riconoscere la stessa persona** scritta in modi diversi e distinguere gli omonimi — punto più critico; (2) estrarre incarichi e carriere dalle fonti; (3) suggerire collegamenti probabili da verificare. Preferenza per modelli **locali** (privacy); scelta ancora da valutare. | DECISO (scelta tecnica APERTA) |

## 6. Aggiornamento

| # | Requisito | Stato |
|---|---|---|
| A1 | Aggiornamento **automatico e tempestivo con AI**, monitorando siti ufficiali dei club e principali fonti calcistiche. | DECISO (obiettivo) |
| A2 | All'inizio **ogni cambio trovato dall'AI va in coda "Da approvare"** (con fonte e attendibilità); un admin approva o scarta. Dopo aver misurato l'errore dell'AI, pubblicazione automatica dei cambi ad attendibilità alta. | DECISO |
| A3 | I collaboratori **segnalano** cambi con una fonte; la segnalazione entra nella stessa coda. | DECISO |
| A4 | **Classifica** aggiornata: club in ordine di classifica con posizione e punti. | DECISO |
| A5 | Elenco delle fonti, frequenza, costi, limiti legali (es. Transfermarkt vieta la raccolta automatica) — **studio delle fonti** prima di costruire l'AI. | APERTO |

## 7. Interfaccia

### 7.1 Navigazione — DECISO
Barra in basso: **Esplora · Cerca · Novità · Seguiti**.
- **Esplora**: paesi → campionati → gironi → club; elenchi per ruolo.
- **Cerca**: schermata dedicata.
- Rete e confronto si aprono dal profilo di una persona.
- **Demo 2**: barra in basso con **due voci, Esplora e Novità** (IPOTESI); Cerca e Seguiti restano fuori e arrivano dopo il riscontro (vedi `docs/DEMO-SPEC.md`).
- Menu riservato agli admin: coda **Da approvare**, gestione utenti.
- Restano validi i dettagli di interazione della demo 1 (indietro un passo alla volta, swipe tra club, Annulla, ecc.) — vedi `docs/DEMO-SPEC.md`.

### 7.2 Cerca — DECISO (nella Demo 2: dopo il riscontro)
Trova club, persone con incarico attuale **e persone dello storico** (oggi libere), con tolleranza agli errori e **filtri avanzati**: ruolo, paese, competizione, ex calciatore. Ogni risultato dice "oggi: …" o "ultimo incarico: …".

### 7.3 Novità — DECISO (nella Demo 2: dalla V2, deciso dal committente l'11/12/2026)
- **Tipi di cambio**: nuovo incarico, uscita, ruolo vacante, cambio di ruolo nello stesso club — con icona, fonte e data.
- **Filtri**: paese, competizione, girone, ruolo, solo seguiti. Nella Demo 2 **senza «solo seguiti»**: Seguiti non c'è.
- **Riepilogo della settimana** in cima (es. "7 nuovi DS, 3 esoneri, 4 ruoli vacanti in Serie D").
- **"Chi conosce?"** su un cambio apre la rete della persona.

### 7.4 Seguiti — DECISO
Ex Preferiti: si seguono persone e club; i loro cambi sono evidenziati nelle Novità e filtrabili. Se una persona seguita cambia club, resta seguita. Base per future notifiche.

### 7.5 Aiuti per l'utente — DECISO
| Aiuto | Quando |
|---|---|
| Zone di classifica (promozione, playoff, salvezza, retrocessione) | Demo 19/12 |
| Filtro ruoli vacanti ("club senza DS / allenatore") | Dopo il riscontro |
| Elenco per ruolo ("tutti i DS della Serie C") | Dopo il riscontro |
| Ricerca su carriera ("ex calciatori del Torino oggi DS") | Versione successiva (con backend) |

## 8. Privacy
- Nessun recapito (U4); solo profili professionali (U5); fonte dichiarata su ogni dato (3.4).
- **Scheda dei rischi** privacy: **prima della v0.3** (dati reali).
- **Consulente privacy**: prima di **qualsiasi apertura esterna o vendita**.
- Entrambe le scelte: deciso dal committente l'11/12/2026 (D6 chiusa).
- ⚠️ **Rischio noto**: con nomi, carriere e rete di **persone reali**, il GDPR si applica già nell'uso interno del team (profilazione su dati pubblici: base giuridica, informativa ai sensi dell'art. 14, diritto di opposizione). Da rivalutare **prima di caricare i dati reali** (v0.3).

---

## 9. Versioni (proposta)

Ogni versione viene **mostrata e accettata dal procuratore** prima di passare alla successiva.

| Versione | Quando | Contenuto | Dati |
|---|---|---|---|
| **Demo 2** | Meeting **19/12/2026**, rilasciata **a passi** (piano: `docs/PIANO-DEMO-2.md`; spec: `docs/DEMO-SPEC.md`) | **V1** (pubblicata il 10/12): Esplora (paesi, competizioni, gironi, club in ordine di classifica con le zone) e scheda club con l'organigramma nuovo, ruoli vacanti, attendibilità e fonte. **V2** (15/12): ruoli in più nella scheda club (solo se la fonte li riporta, vedi 3.3), profilo persona (storico + carriera), rete di una persona, confronto tra due, **Novità** (4 tipi di cambio, riepilogo della settimana, filtri). **Svizzera** come esempio estero. Il resto (Cerca, Seguiti, Segnala, Da approvare, utenti, login simulato) **si decide dopo il riscontro** del procuratore. Nessun recapito. | **Persone, fonti e link finti**, club veri, **classifica reale** da istantanea (vedi §10). GitHub Pages. |
| **Studio fonti** | Dicembre–gennaio, in parallelo | Catalogo fonti per paese/competizione/ruolo, prova su **un girone di Serie D**, costi, limiti legali, frequenza. Chiude il resto di 3.3, A5 e la scelta dello stack. | — |
| **v0.3 – Dati reali** | Dopo il 19/12 | Backend scelto, **login vero**, hosting **privato**, import dell'Excel Serie D 2026-27 e dello storico 2022-23. | Reali (Serie D + campione A-C) |
| **v0.4 – AI pilota** | Dopo lo studio fonti | Aggiornamento AI su un girone, coda "Da approvare" reale, segnalazioni reali, riconoscimento della stessa persona. | Reali |
| **v1.0 – Team** | — | Serie A-D complete e aggiornate, ricerca su carriera, notifiche sui seguiti. | Reali |
| **v2 – Prodotto** | — | "Come arrivo a X", mappa della rete (PC), estero reale, più clienti, abbonamenti, adeguamento privacy completo. | Reali |

### v0.3a — fondamenta con dati finti
Costruita sui rami, **non ancora approvata dal committente** (`docs/adr/0004`). Stack: `docs/adr/0003`.

| Funzione | Cosa fa | Cosa manca |
|---|---|---|
| **Accesso con 2FA** | Solo su invito: email, password e codice di un'app di autenticazione. Senza accesso non si vede nessun dato. | Utenti creati e abilitati dal pannello di Supabase (nessuna schermata Utenti); nessun «cambia» o «dimentica password»; **sessione unica non attiva** (serve il piano a pagamento). |
| **Coda «Da approvare»** | Solo Admin: ogni proposta con prima e dopo, fonte e chi l'ha creata; approva o scarta. Il catalogo si scrive solo approvando; da lì nascono le Novità. | Si approva una proposta alla volta. |
| **Import da file** | Solo Admin: file .xlsx o .csv sul modello, anteprima (nuove, già presenti, dubbi, scartate), poi le righe buone entrano in coda. | Lo Storico non si importa. |
| **Inserimento manuale** | Una persona o un ruolo, con fonte, verso la coda. | Si costruisce a parte, non ancora unito. |

La data di riferimento di Novità è quella fissata sull'organizzazione, se c'è, altrimenti il giorno corrente in Italia (`docs/adr/0004`).

### v0.3b — estero anticipato (29/12/2026)
Su richiesta del procuratore l'**estero con dati reali**, previsto in v2, è **anticipato** e passa davanti alla v0.3c (decisione n. 90). Primo passo: i club di otto campionati esteri, senza persone né classifica (elenco in `DEMO-SPEC.md`, «Campionati esteri»). Vengono poi l'approvazione di più proposte insieme, l'import estero e il filtro «Mercato Italia».

## 10. Dati della Demo 2
- **Club veri** della stagione 2026-27, stemmi segnaposto, competizioni e gironi **completi** (servono per la classifica). V1: Serie A, un girone di Serie D, Super League. Altre competizioni dopo il riscontro del procuratore.
- **Classifica reale**: uno script salva un'**istantanea** nei dati dell'app, con data e fonte; si rilancia prima di ogni versione. Il telefono non chiama mai la fonte. Fonte e condizioni d'uso si verificano e si approvano prima (F0 del piano).
- **Persone, fonti e link finti**, non apribili. Per la V2, carriere costruite apposta per far emergere la rete: ex compagni di squadra oggi DS e allenatore, catena di conoscenze, omonimi, collegamenti con la Svizzera.
- Incarichi con tutte le attendibilità e alcuni ruoli vacanti.
- Per le Novità (V2), **cambi finti** coerenti con lo storico, con fonte e data.
- Nessuna etichetta "DEMO".

## 11. Decisioni aperte
| # | Tema | Quando si decide |
|---|---|---|
| D1 | Ruoli fuori organigramma (3.3) | **Decisa in parte** l'11/12/2026; il resto dopo lo studio fonti |
| D2 | Visualizzazione ruoli non verificati (3.5) | **Decisa** l'11/12/2026 |
| D3 | Stack backend (Supabase, Spring Boot, ibrido) e database a grafo | **Chiusa** il 21/12/2026: Supabase in regione UE (`docs/adr/0003`). Nessun database a grafo: Rete e Confronto si calcolano nell'app |
| D4 | Fonti, frequenza, costi, AI locale o cloud | Studio fonti |
| D5 | Nome della squadra giovanile principale in Serie C | Studio fonti |
| D6 | Momento del consulente privacy (vedi §8) | **Chiusa** l'11/12/2026: scheda dei rischi prima della v0.3, consulente prima di qualsiasi apertura esterna o vendita |
| D7 | Repository: torna privato quando arrivano i dati reali | v0.3 |
