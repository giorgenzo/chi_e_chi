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

## 3. Struttura dei dati

### 3.1 Geografia e competizioni — DECISO
- Gerarchia: **Paese → Competizione → Stagione → Girone (se c'è) → Club**.
- Un club appartiene a una competizione **per stagione** (promozioni e retrocessioni non rompono lo storico).
- Ruoli ed etichette delle squadre giovanili **adattabili per paese e competizione**.

### 3.2 Organigramma standard — DECISO (salvo 3.3)
Uguale per tutti i club, ruoli vuoti compresi.

| Prima squadra | Settore giovanile |
|---|---|
| Presidente / CEO | Responsabile settore giovanile |
| Direttore sportivo | Scouting (0…N persone) |
| Scouting (0…N persone) | Allenatore squadra giovanile principale |
| Allenatore prima squadra | |

- **Scouting** è un ruolo con più persone: nella scheda si vedono le prime 2, poi "+N".
- **Squadra giovanile principale**: stesso ruolo, nome a schermo per competizione — *Primavera* (Serie A, B), *Juniores Nazionale U19* (Serie D), *U21* (Svizzera); Serie C **da verificare** club per club.
- Il confronto tra club si fa **solo** sui ruoli standard.

### 3.3 Ruoli fuori organigramma (DG, DT, coordinatori…) — APERTO
Proposta: sezione "Altri dirigenti" riempita solo quando la fonte li riporta. **Si decide dopo lo studio delle fonti.**

### 3.4 Incarico — DECISO
Ogni incarico (persona + ruolo + club) ha:
- **stagione/i**, con data di inizio e fine **solo se la fonte la riporta**;
- **fonte** (link), **data di verifica**, **attendibilità**: *Alta* (fonte ufficiale) · *Media* (fonte secondaria identificabile) · *Non verificato* · *Fonti discordanti* — stessa scala dell'Excel del procuratore.
- Fonte, data e attendibilità sono **visibili a tutti gli utenti**.

### 3.5 Ruoli non verificati o vuoti — APERTO
Come mostrarli (stato visibile, candidato probabile, nascosti) si decide **dopo lo studio delle fonti**. Nell'Excel di Serie D sono circa 4 incarichi su 10.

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
| N2 | **Rete di una persona**: nel profilo, le persone collegate raggruppate per club e stagione. | IPOTESI (demo 19/12) |
| N3 | **Confronto tra due persone**: club, stagioni e conoscenze in comune. | IPOTESI (demo 19/12) |
| N4 | **"Come arrivo a X"**: dalle persone che il team conosce al DS cercato, percorso più corto. Richiede di salvare le conoscenze del team. | IPOTESI (versione vera) |
| N5 | **Mappa visiva** della rete. | IPOTESI (versione PC) |
| N6 | Architettura a **grafo** (persone, club, stagioni come nodi). Tecnologia da scegliere in sviluppo. | DECISO (scelta tecnica APERTA) |
| N7 | AI/ML per: (1) **riconoscere la stessa persona** scritta in modi diversi e distinguere gli omonimi — punto più critico; (2) estrarre incarichi e carriere dalle fonti; (3) suggerire collegamenti probabili da verificare. LLM locale o in cloud da valutare. | DECISO (scelta tecnica APERTA) |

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
- Menu riservato agli admin: coda **Da approvare**, gestione utenti.
- Restano validi i dettagli di interazione della demo 1 (indietro un passo alla volta, swipe tra club, Annulla, ecc.) — vedi `docs/DEMO-SPEC.md`.

### 7.2 Cerca — DECISO
Trova club, persone con incarico attuale **e persone dello storico** (oggi libere), con tolleranza agli errori e **filtri avanzati**: ruolo, paese, competizione, ex calciatore. Ogni risultato dice "oggi: …" o "ultimo incarico: …".

### 7.3 Novità — DECISO
- **Tipi di cambio**: nuovo incarico, uscita, ruolo vacante, cambio di ruolo nello stesso club — con icona, fonte e data.
- **Filtri**: paese, competizione, girone, ruolo, solo seguiti.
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
- Consulente privacy: **prima della vendita** (scelta del committente).
- ⚠️ **Rischio noto**: con nomi, carriere e rete di **persone reali**, il GDPR si applica già nell'uso interno del team (profilazione su dati pubblici: base giuridica, informativa ai sensi dell'art. 14, diritto di opposizione). Da rivalutare **prima di caricare i dati reali** (v0.3).

---

## 9. Versioni (proposta)

Ogni versione viene **mostrata e accettata dal procuratore** prima di passare alla successiva.

| Versione | Quando | Contenuto | Dati |
|---|---|---|---|
| **Demo 2** | Meeting **19/12/2026**, rilasciata **a passi** (piano: `docs/PIANO-DEMO-2.md`; spec: `docs/DEMO-SPEC.md`) | **V1** (~9/12): Esplora (paesi, competizioni, gironi, club in ordine di classifica con le zone) e scheda club con l'organigramma nuovo, ruoli vacanti, attendibilità e fonte. **V2** (~14-15/12): profilo persona (storico + carriera), rete di una persona, confronto tra due. **Svizzera** come esempio estero. Il resto (Cerca, Novità, Seguiti, Segnala, Da approvare, utenti, login simulato) **si decide dopo il riscontro** del procuratore. Nessun recapito. | **Persone, fonti e link finti**, club veri, **classifica reale** da istantanea (vedi §10). GitHub Pages. |
| **Studio fonti** | Dicembre–gennaio, in parallelo | Catalogo fonti per paese/competizione/ruolo, prova su **un girone di Serie D**, costi, limiti legali, frequenza. Chiude 3.3, 3.5, A5 e la scelta dello stack. | — |
| **v0.3 – Dati reali** | Dopo il 19/12 | Backend scelto, **login vero**, hosting **privato**, import dell'Excel Serie D 2026-27 e dello storico 2022-23. | Reali (Serie D + campione A-C) |
| **v0.4 – AI pilota** | Dopo lo studio fonti | Aggiornamento AI su un girone, coda "Da approvare" reale, segnalazioni reali, riconoscimento della stessa persona. | Reali |
| **v1.0 – Team** | — | Serie A-D complete e aggiornate, ricerca su carriera, notifiche sui seguiti. | Reali |
| **v2 – Prodotto** | — | "Come arrivo a X", mappa della rete (PC), estero reale, più clienti, abbonamenti, adeguamento privacy completo. | Reali |

## 10. Dati della Demo 2
- **Club veri** della stagione 2026-27, stemmi segnaposto, competizioni e gironi **completi** (servono per la classifica). V1: Serie A, un girone di Serie D, Super League. Altre competizioni dopo il riscontro del procuratore.
- **Classifica reale**: uno script salva un'**istantanea** nei dati dell'app, con data e fonte; si rilancia prima di ogni versione. Il telefono non chiama mai la fonte. Fonte e condizioni d'uso si verificano e si approvano prima (F0 del piano).
- **Persone, fonti e link finti**, non apribili. Per la V2, carriere costruite apposta per far emergere la rete: ex compagni di squadra oggi DS e allenatore, catena di conoscenze, omonimi, collegamenti con la Svizzera.
- Incarichi con tutte le attendibilità e alcuni ruoli vacanti.
- Nessuna etichetta "DEMO".

## 11. Decisioni aperte
| # | Tema | Quando si decide |
|---|---|---|
| D1 | Ruoli fuori organigramma (3.3) | Dopo lo studio fonti |
| D2 | Visualizzazione ruoli non verificati (3.5) | Dopo lo studio fonti |
| D3 | Stack backend (Supabase, Spring Boot, ibrido) e database a grafo | Dopo il 19/12 |
| D4 | Fonti, frequenza, costi, AI locale o cloud | Studio fonti |
| D5 | Nome della squadra giovanile principale in Serie C | Studio fonti |
| D6 | Momento del consulente privacy (vedi §8) | Prima della v0.3 |
| D7 | Repository: torna privato quando arrivano i dati reali | v0.3 |
