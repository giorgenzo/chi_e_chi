# DESIGN.md — Chi è Chi (Demo 2)

> Formato ispirato a awesome-design-md; regole prese da ui-ux-pro-max (profilo "CRM & anagrafica" + "Squadra/club sportivo", checklist mobile "pro").
> Nome del progetto: **Chi è Chi**. L'app non mostra il nome a schermo: si riconosce dal logo.
> Aggiornato al 13/12/2026 per la V2 della Demo 2 (Profilo, Rete, Confronto, Novità). Le parti della demo 1 legate ai recapiti sono state tolte (ADR 0002).

## Overview

Strumento di lavoro per il team di un procuratore sportivo: un'anagrafica dei dirigenti ("chi ricopre ogni ruolo, da dove viene"), usata con una mano, spesso in movimento o all'aperto. **Nessun recapito** (ADR 0002): niente telefoni, email, Chiama o WhatsApp.
Tre parole guida: **veloce, leggibile, sobrio**.
Stile: **scuro minimal sportivo**, cioè tema scuro OLED con impostazione piatta (Flat / Swiss). Niente decorazioni: lo spazio visivo va ai **nomi delle persone**; il colore serve solo a dire **dove sei** (elemento scelto), **in che zona di classifica** è un club e **quanto è sicuro un dato**.

Regola dei 3 tocchi: dall'apertura all'organigramma di un club qualsiasi non servono più di 3 tocchi (Italia: Competizione o Girone ▸ club; estero: Europa ▸ campionato ▸ club). Con i selettori già sulla scelta giusta (vengono ricordati) basta 1 tocco.

## Colors

### Superfici
| Token | Valore | Uso |
|---|---|---|
| `bg` | `#000000` | Sfondo app (nero OLED) |
| `surface-1` | `#121212` | Card club, righe persona, selettori |
| `surface-2` | `#1C1C1E` | Pannelli dal basso (Fonte, elenco Scouting), segmento scelto |
| `border` | `#2A2A2C` | Divisori sottili (1px) |

### Testo
| Token | Valore | Uso |
|---|---|---|
| `text-1` | `#F5F5F5` | Nomi, titoli |
| `text-2` | `#A1A1A6` | Ruoli, città, date, punti (contrasto ≥ 4,5:1 su `surface-1`) |
| `text-3` | `#8E8E93` | Testo segnaposto, icone degli stati vuoti; contrasto ≥ 4,5:1 anche su `surface-2` |

### Accento e semantici
| Token | Valore | Uso |
|---|---|---|
| `accent` | `#22C55E` (verde campo) | **Unico accento**: elemento scelto (focus), evidenza del club al ritorno in lista, zona Promozione. Non è più legato a un tasto d'azione (il tasto Chiama non esiste più) |
| `on-accent` | `#03140A` | Testo e icone sopra l'accento |
| `accent-soft` | `rgba(34,197,94,0.14)` | Evidenza del club al ritorno in lista, etichetta Alta nel pannello Fonte |
| `warning` | `#F5A524` | Stato **Vacante**, etichetta **Fonti discordanti**, avviso "valori di prova" sulla classifica |
| `warning-soft` | `rgba(245,165,36,0.14)` | Sfondo dell'etichetta Fonti discordanti |

### Zone di classifica
Solo 4 tipi (decisione dell'08/12): niente zone europee, niente divisione in gruppi. Striscia colorata a sinistra della card club, sempre accompagnata dal nome della zona (il colore da solo non basta).
| Token | Valore | Zona |
|---|---|---|
| `zona-promozione` | `#22C55E` | Promozione |
| `zona-playoff` | `#3B82F6` | Playoff |
| `zona-salvezza` | `#F5A524` | Salvezza (a schermo "Playout" in Serie D, "Spareggio" in Super League) |
| `zona-retrocessione` | `#EF4444` | Retrocessione |

Colori dei club: usati **solo** nello stemma segnaposto (cerchio con iniziali). Mai loghi ufficiali. Colori sconosciuti → grigio neutro (`#3A3A3C` con iniziali `#F5F5F5`).

## Typography

### Font Family
Font di sistema (`-apple-system, "SF Pro Text", Roboto, "Segoe UI", sans-serif`): zero download, apertura istantanea, aspetto nativo su iPhone e Android.

### Hierarchy
| Livello | Dimensione / peso | Uso |
|---|---|---|
| Titolo schermata | 22 / 700 | Nome club nella scheda |
| Nome persona | 17 / 600 | Righe persona: è il testo più importante |
| Nome club (card) | 17 / 600 | Lista club |
| Corpo | 15 / 400 | Stati vuoti, testi dei pannelli |
| Ruolo / meta | 13 / 500, `text-2` | Ruolo, città, punti, "Aggiornato 2 giorni fa", attribuzione della classifica |
| Etichetta | 11 / 700, maiuscolo, spaziatura +0,04em | Attendibilità (MEDIA, FONTI DISCORDANTI), sezioni (PRIMA SQUADRA) |

### Principles
- Le dimensioni seguono l'impostazione dei caratteri del telefono fino a circa +30%, poi restano stabili.
- Campi di input a **16px minimo**, altrimenti iPhone fa lo zoom automatico.
- Mai testo sotto i 11px; il testo normale non scende sotto i 13px.
- Posizioni e punti di classifica con cifre a larghezza fissa (`font-variant-numeric: tabular-nums`).

## Layout

### Spacing System
Scala a 4px: 4 · 8 · 12 · 16 · 24 · 32. Margine laterale schermate: 16px.

### Grid & Container
- Progettato per 390×844 (iPhone standard), funzionante da 360 a 430px.
- Da PC: colonna larga 430px centrata, sfondo esterno `bg`.
- Rispetto delle zone sicure (notch e barra dei gesti) per intestazioni, selettori e pannelli: `env(safe-area-inset-*)`.
- Nessuno scorrimento orizzontale della pagina (lo swipe tra club è un gesto, non uno scroll).

### Whitespace Philosophy
Righe compatte ma toccabili: si vedono più nomi possibile senza rinunciare ai 44px di area toccabile.

## Elevation & Depth

Nessuna ombra. La profondità si dà solo con le superfici (`bg` → `surface-1` → `surface-2`).
I pannelli dal basso (Fonte, elenco Scouting) hanno sotto uno sfondo scurito al 60%.

## Shapes

| Elemento | Raggio |
|---|---|
| Card club, pannelli | 14px |
| Selettori, tasti | 12px |
| Etichette, pallini | pieno (999px) |
| Stemma segnaposto | cerchio |

## Components

Componenti condivisi (fase F1): `RigaPersona`, `EtichettaAttendibilita`, `PannelloFonte`, `Attribuzione`, `Stemma`, `Foglio` (pannello dal basso), `Toast`, `StatoVuoto`.

### Logo
Simbolo astratto originale (niente testo, niente elementi di club reali): monogramma geometrico in `accent` su `bg`. Usato in alto a sinistra in Esplora e come icona dell'app sulla schermata Home del telefono.

### Barra in basso
Due voci, **Esplora** e **Novità** (V2, *IPOTESI*; in V1 non c'era). Fissa in basso, sfondo `bg` con un divisore `border` sopra, rispetta la zona sicura. Ogni voce: icona 24px sopra il testo (13/600); scelta in `accent`, l'altra in `text-2`. Si vede **solo nelle due sezioni**: scheda club, Profilo, Rete e Confronto hanno ‹ Indietro e niente barra. Il contenuto e i messaggi brevi stanno sopra la barra, i pannelli dal basso la coprono. La vecchia barra Squadre · Novità · Preferiti · Recenti non esiste più.

### Selettori di Esplora
Fissi in alto, controlli a segmenti. Prima riga: **Italia · Europa** (Europa è ogni paese che non è l'Italia, Svizzera compresa). In Italia: **Competizione ▸ Girone** (il girone solo dove esiste). Ricordano l'ultima scelta. Un girone che esiste ma non è nella demo si vede come "Girone non incluso".
- **Europa, elenco**: una card per campionato (stessa card dei club, senza stemmi, bandiere o loghi): paese (17/600), sotto «Bundesliga · 18 club» (13, `text-2`). Nell'ordine dei paesi; un paese con più competizioni ha una riga per ognuna. Nomi mai tagliati.
- **Europa, campionato aperto**: al posto dell'elenco i club. Sotto la prima riga resta fissa una riga su `surface-1`, alta almeno 44px: «‹ Campionati» e «Germania · Bundesliga» (va a capo se non ci sta). Tutta la riga, o di nuovo «Europa», riporta all'elenco.
- **Larghezza delle voci**: pari, ma una voce non è mai più stretta del suo testo né di 44px.
Sotto i selettori, la **data della classifica** ("Classifica al 07/12"). Con molte voci (es. 9 gironi) la riga scorre di lato e l'ultima voce visibile resta tagliata a metà, per far capire che ce ne sono altre.

### Riga di attribuzione della classifica
**Sotto la classifica**, in Esplora: "Classifica da Wikipedia, voce «Serie A 2026-2027» (versione del 08/12/2026), licenza CC BY-SA 4.0. Dati rielaborati." (13/500, `text-2`). La voce (link alla versione precisa) e la licenza sono **link veri e apribili** (sottolineati, `text-1`): sono gli **unici link apribili dell'app**, perché li chiede la licenza. La data della classifica non si ripete qui: sta sotto i selettori.

### Card club (lista)
Riga su `surface-1`, altezza ~72px: striscia della zona a sinistra · posizione (cifre fisse) · stemma segnaposto 40px · nome club (17/600) + città (13, `text-2`; **solo in Serie D e fuori dall'Italia**) · punti. Un tocco apre la scheda. Nessuna stellina, nessuna anteprima di recapiti.

### Scheda club
- Intestazione: freccia indietro, stemma, nome club (22/700), competizione e girone, **posizione e punti**, "Aggiornato N giorni fa" (la verifica più recente tra i suoi dati). Nessun tasto Aggiorna.
- Frecce ‹ › con l'indicatore "3 di 18 · Serie D Girone A": club precedente/successivo **nell'ordine di classifica** della lista di provenienza.
- Tab **Prima squadra | Settore giovanile**: si cambiano **solo toccando**. Lo swipe orizzontale cambia club.
- **Solo i ruoli con un nome o Vacanti** (F3e), in ordine di organigramma. Un ruolo senza dati non ha riga. Le altre persone della riga stanno dietro l'indicatore «persone +N», che apre l'elenco completo in un pannello dal basso.
- **Co-presidente e Patron** (F3e): ruoli con la loro etichetta, nel «+N» del Presidente. Senza Presidente la riga porta il nome del ruolo vero.
- Niente Recapito del club.

### Riga persona
- Ruolo (13/500, `text-2`, una riga con i puntini) sopra, nome (17/600) sotto: va a capo (di norma fino a 2 righe) e **non si taglia mai**.
- **Nessun tasto di contatto**: niente Chiama, WhatsApp, Aggiungi numero, menu ⋯, stellina.
- Due stati (F3e, deciso il 12/12/2026):
  1. **Nome**, senza etichette di attendibilità (stanno nel pannello Fonte). **Fonti discordanti**: i due nomi in sospeso, "Nome A o Nome B", con l'etichetta FONTI DISCORDANTI.
  2. **Vacante**: testo "Vacante" in `warning` (17/600) e sotto la nota della fonte (13, `text-2`, es. "Esonero, sostituto non ancora annunciato").
- **Squadra seguita** (F3c): accanto al nome, dopo «·», in testo secondario (13/400, `text-2`, stile `.qualifica`): «U17», per scout e allenatori giovanili. Va a capo col nome.
- **Qualifica ufficiale, aree e responsabile** (v0.3b, scheda club e profilo): righe in testo secondario (13, `text-2`) dentro la riga, solo per chi le ha: la qualifica sotto il nome, poi «In carica dal…», «Segue: …», «Risponde a: …». Se il responsabile è collegato, «Risponde a» è un tasto a sé sotto la riga (alto 44px, mai dentro il tasto della riga), con il nome in `text-1` sottolineato.
- **Riga secondaria** (F3b, solo scheda club), in testo secondario (13, `text-2`, come la nota del Vacante), sempre per intero: va a capo, non usa i puntini e non taglia i nomi lunghi (a 375px e con testo +30%).
  - «In carica dal GG/MM/AAAA»: dentro la riga del titolare, sotto il nome, solo se la fonte riporta la data di inizio nella stagione corrente.
  - «Prima: Nome Cognome, fino al GG/MM/AAAA»: riga a parte (`riga precedente`, alta almeno 44px, senza separatore) sotto il titolare o sotto «Vacante». Il tocco apre il pannello Fonte dell'incarico concluso. Nessun colore o etichetta nuovi.
- Il tocco su un **nome** apre il **Profilo persona**; su **Vacante**, **Fonti discordanti** e «Prima: …» apre il **pannello Fonte**. Vale anche nell'elenco del «+N».

### Profilo persona
- ‹ Indietro, poi nome (22/700, mai tagliato), «Oggi: …» o «Ultimo incarico: …» (15, `text-2`; la stessa frase di Rete e Confronto) e i profili professionali come testo non apribile.
- Sezioni in blocchi con etichetta maiuscola: Incarico attuale, Storico, Carriera da calciatore, Rete (conteggio e 3 nomi), poi il tasto contorno «Confronta con…» a tutta larghezza. Una sezione senza dati non compare.
- Ogni voce apre la sua Fonte. I club della demo hanno accanto una **freccia separata** che apre la scheda; gli altri sono solo testo.

### Rete
- Nome della persona (17/600), controllo a segmenti **Tutti | Oggi con un incarico**, conteggio.
- Una riga per persona collegata, tutta toccabile (apre il Profilo): nome, incarico di oggi (`text-1`), poi, per ogni club condiviso, «Club» (13/600, `text-1`) con le stagioni accanto (`text-2`) e sotto la frase del legame (13, `text-2`): «Compagni di squadra», «Entrambi: Ruolo», oppure «Cognome: Ruolo» per ciascuno, con il cognome in `text-1`/600 (nome intero se i cognomi coincidono). Le stagioni di fila diventano un intervallo. Con «Tutti», chi ha un incarico oggi sta nella sezione «Oggi con un incarico · N» in cima, poi «Senza incarico oggi · N» (solo se ci sono entrambe).

### Confronto
- Scelta della persona: campo a 16px minimo, risultati come righe della Rete (l'incarico distingue gli omonimi).
- In cima le due persone, poi **Club e stagioni in comune** (con i ruoli di ciascuna) e **Conoscenze in comune** (con «Con Nome» sopra i legami di ognuna).

### Novità
- In cima il **riepilogo** degli ultimi 7 giorni (riquadro `surface-1`), conteggi per tipo con icona.
- **Filtri** su due colonne, Ruolo a tutta riga: riquadri di almeno 52px con nome del filtro e valore, menu del telefono sopra; bordo `accent` quando il filtro è scelto.
- **Card del cambio**: tipo con icona e «3 giorni fa», persona (17/600; «Vacante» in `warning`), ruolo, club con stemma, e sotto un divisore la fonte con la data e il tasto contorno **«Chi conosce?»** (apre la Rete). Il colore `warning` segna solo il vacante.
- Senza risultati: stato vuoto «Nessun cambio con questi filtri». Nessun testo tagliato: tutto va a capo.

### Etichetta di attendibilità
Pillola 11/700 maiuscola. In riga compare solo **Fonti discordanti** (sfondo `warning-soft`, testo `warning`). Nel pannello Fonte: **Alta** con sfondo `accent-soft` e testo `accent`, **Media** con contorno `border` e testo `text-2`.

### Pannello Fonte
Pannello dal basso: chi (persona · ruolo · club, oppure "Ruolo vacante"), nome della fonte con icona, "Verificato il 05/12/2026 (3 giorni fa)", attendibilità. Con un indirizzo web vero il link «Apri articolo»; con le fonti inventate della demo «Link disponibile con i dati reali», non cliccabile. Con Fonti discordanti mostra le due fonti una sotto l'altra. Si chiude toccando fuori o con Indietro.

### Messaggi brevi (toast)
In basso, sopra la zona sicura, 2,5 secondi.

### Messaggio con Annulla
Come i messaggi brevi, ma dura 5 secondi e ha a destra "ANNULLA" in `accent` (11/700).

### Stato vuoto
Al centro: icona SVG 40px in `text-3`, una riga in `text-2` (15/400), se serve un tasto contorno "Vai a Esplora".

### Feedback al tocco
Ogni elemento toccabile reagisce subito: stato premuto con `surface-2` o leggera riduzione (scala 0,97) in 100ms. Nessun effetto che dipenda dal passaggio del mouse.

## Motion

| Movimento | Durata | Curva |
|---|---|---|
| Scheda club che entra o esce (da destra) | 250ms | ease-out |
| Pannello dal basso | 200ms | ease-out |
| Swipe tra club | segue il dito; al rilascio 180ms | ease-out |
| Stato premuto | 100ms | lineare |
| Evidenza del club al ritorno in lista | 600ms (dissolvenza di `accent-soft`) | ease-in-out |

Con `prefers-reduced-motion`: solo dissolvenze brevi, niente scorrimenti.

## Do's and Don'ts

### Do
- Mettere il nome della persona al centro di ogni elemento.
- Un solo accento verde, per l'elemento scelto e la zona Promozione.
- Mostrare solo ciò che si sa: un nome o un Vacante con la sua fonte. Niente righe per dire che un dato manca.
- Aree toccabili ≥ 44×44px, almeno 8px tra due tasti.
- Icone SVG coerenti (stesso spessore), sempre con testo o etichetta accessibile.
- Contrasto ≥ 4,5:1 verificato sul tema scuro.
- Rispettare `prefers-reduced-motion`: animazioni ridotte al minimo.

### Don't
- Nessun nome dell'app a schermo, nessuno splash, nessuna introduzione, nessuna etichetta "DEMO".
- Nessun logo o elemento grafico ufficiale dei club.
- Nessun recapito e nessun tasto di contatto (ADR 0002): niente telefoni, email, Chiama, WhatsApp, Aggiungi numero, Recenti.
- Nessun link inventato apribile: con i dati demo l'unico link è l'attribuzione della classifica; fonti e profili inventati si mostrano come testo.
- Nessuna emoji come icona.
- Niente ombre, sfumature o effetti vetro.
- Niente testo sotto 11px, niente testo grigio su grigio.
- Lo swipe non cambia mai le tab (cambia solo club).
