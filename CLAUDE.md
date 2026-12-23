# CLAUDE.md — Chi è Chi

## Il progetto
Web app mobile per **il team di un procuratore sportivo**: un "Transfermarkt dei dirigenti". Dice **chi ricopre ogni ruolo** nei club (organigramma standard), **da dove viene** (storico e carriera da calciatore), **con chi ha lavorato o giocato** (rete) e **cosa è cambiato**.
Si parte dall'Italia (Serie A, B, C, D) con una struttura che accoglie i campionati esteri senza riprogettare: la Svizzera è l'esempio.
L'app **non contiene recapiti** ed è pensata **multi-utente** su invito, con Admin e Collaboratori (ADR 0002).

**Demo 2 chiusa**: accettata al meeting del 19/12/2026 (piano e storia: `docs/PIANO-DEMO-2.md`).
**Ora: v0.3a**, le fondamenta di v0.3 con **soli dati finti**: database, accesso con 2FA, coda «Da approvare», import da file e inserimento manuale. Stack deciso: **Supabase** in regione UE (ADR 0003), dati per organizzazione e scritture solo per approvazione (ADR 0004). Piano: `gestione/21-PIANO-v0.3a.md` nel repository privato.
Blocco in corso: **8, integrazione e preparazione della pubblicazione** (ramo `v03a/integrazione`). Il blocco 7 (inserimento manuale) è sul ramo `v03a/manuale` e si unisce più tardi. Niente codice fuori dal piano senza una mia istruzione.
Ogni versione viene approvata da me e poi dal procuratore prima della successiva. **Non anticipare funzioni non approvate**: si costruisce solo ciò che è nella versione in corso del piano.

## Comandi per verificare
- Test: `npm test` · Tipi: `npm run typecheck` · Build: `npm run build` · Sviluppo: `npm run dev`
- Dati finti: `npm run genera-dati` · Classifica: `npm run classifica`
- Prima di dire che un lavoro è finito: test e build, e riporta l'esito (numero di test, errori).

## Documenti da leggere prima di scrivere codice
1. `docs/PIANO-DEMO-2.md`: versioni, fasi, chi lavora su cosa, criteri di "fatto".
2. `docs/DEMO-SPEC.md`: cosa fa ogni versione della Demo 2 (schermate, interazioni, cosa resta fuori).
3. `docs/REQUISITI-v2.md`: requisiti del prodotto e stato di ogni decisione (DECISO / APERTO / IPOTESI).
4. `DESIGN.md`: colori, tipografia, componenti, animazioni, cose da fare e da evitare.
5. `CONTEXT.md`: glossario del dominio. Usa **questi termini** nel codice e nell'interfaccia (Persona, Ruolo, Incarico, Attendibilità, Fonte, Collegamento, Rete, Cambio…). I termini della demo 1 elencati in fondo non si usano più.
6. `docs/adr/`: decisioni difficili da cambiare (0002: nessun recapito, app condivisa dal team, sostituisce la 0001; 0003: Supabase; 0004: organizzazioni e scritture solo per approvazione).
7. `docs/fonti/feedback-2026-11-30.md`: il feedback originale del procuratore dopo la demo 1.

Se una richiesta contraddice questi documenti, segnalalo prima di procedere.
Le decisioni **APERTE** non si chiudono nel codice: se una schermata ne ha bisogno, proponi un'ipotesi, segnalala come tale nella spec e aspetta la conferma.
Se un termine viene chiarito, aggiorna `CONTEXT.md`.

## Repository pubblico: cosa può entrarci
- Il repository `chi_e_chi` è **pubblico**. Ci vanno **solo codice, dati finti e specifiche**.
- **Nessun altro materiale del procuratore nel repository, oltre al file già presente `docs/fonti/feedback-2026-11-30.md`**: quel file resta dov'è e la storia git non si tocca (deciso il 02/12/2026). Nient'altro: messaggi, vocali, Excel, nomi di persone reali, nemmeno in commenti, test, nomi di file o messaggi di commit.
- Il materiale privato (Excel e messaggi del procuratore) sta **fuori da questo repository**, nel repository privato `chi_e_chi_privato` (Excel nella sottocartella `excel/`). Si può leggere per le analisi, ma qui entrano solo risultati anonimi (es. conteggi dei ruoli, mai i nominativi).
- Il **percorso sul Mac** di quella cartella non si scrive qui (contiene un nome reale): sta in `CLAUDE.local.md`, che non viene versionato. Agli agenti nei worktree il percorso si passa nel prompt.
- Torna privato quando arrivano i dati reali (v0.3, D7).

## Tecnologia
- React + TypeScript + Vite. Indirizzi con `#` (HashRouter, scelto il 26/11/2026).
- Pubblicazione su **GitHub Pages**: il workflow pubblica a ogni push su `main`. In `vite.config.ts` il `base` deve essere `/chi_e_chi/`.
- Tutte le schermate leggono i dati **solo** dal **servizio dati** (un'interfaccia TypeScript), comprese rete e confronto: le schermate chiedono "la rete di X", non la calcolano. Nella demo l'implementazione legge file JSON e calcola in memoria; nell'app vera risponderà il backend. Le schermate non devono sapere da dove arrivano i dati.
- I dati del singolo utente, quando arriveranno (Seguiti, ricerche recenti…), stanno sul telefono (localStorage) dietro un'interfaccia separata, con letture e scritture protette da try/catch.
- **Nessun recapito** (telefoni, email di persone o club). Ammessi solo link a **profili professionali**: nella demo sono inventati e non si aprono.
- Backend: **Supabase** (ADR 0003 e 0004); il sito resta statico. Con `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` l'app si apre solo dopo l'accesso (email, password, 2FA) e legge dal database; **senza, è la demo**. In locale stanno in `.env.local` (modello: `.env.example`); per GitHub Pages sono **variabili** del repository, passate al solo build. La chiave di servizio non entra mai nel client né nel repository.
- Nessun nome dell'app a schermo, nessun logo ufficiale dei club, nessuna etichetta "DEMO".

## Dati demo
- **Club veri** (nomi reali della stagione 2026-27), stemmi segnaposto. Prima di usare un club, **verifica con una ricerca web la composizione** della competizione o del girone e **mostrami l'elenco**: lo confermo io.
- **Classifica reale**: la prende uno **script** da Wikipedia in italiano e salva un'**istantanea** nei dati dell'app. Il telefono non chiama mai la fonte. Lo script si rilancia prima di ogni versione.
- I file della classifica sono sotto **CC BY-SA 4.0**, con fonte, versione e licenza, e stanno **separati** dai dati inventati, che non ricadono sotto quella licenza.
- **Persone, fonti e link inventati**, non apribili. Unica eccezione: il link di attribuzione della classifica, vero e apribile.
- Organigramma e ruoli: `docs/DEMO-SPEC.md`. Un ruolo nuovo si aggiunge solo se lo hanno quasi tutti i club del campione (vedi piano, F0).

## Lavoro con più agenti
- Prima una fase di **fondamenta** fatta da un solo agente (modello dati, interfaccia del servizio dati, componenti condivisi, rotte), poi agenti **in parallelo**, ciascuno in un **proprio worktree e ramo git** (`demo2/<fase>`), con i suoi test e il suo **criterio di "fatto"** scritto nel piano.
- Un agente modifica solo i file della sua fase. Se gli serve cambiare un file condiviso (tipi, servizio dati, componenti comuni, rotte, `package.json`), non lo fa: lo scrive nel resoconto e se ne occupa l'integrazione.
- Nessuna dipendenza nuova senza la mia conferma.
- Fine fase: test verdi, `npm run build` senza errori, commit e push del ramo, resoconto breve (cosa è fatto, cosa no, come provarlo).

## Come lavorare con me
- Parla sempre in **italiano**.
- Procedi **un passo per volta**: proponi cosa stai per fare e aspetta il mio "via" prima dei passaggi importanti.
- Spiega le modifiche e le scelte in modo tecnico ma non troppo, anche con la logica di business dietro.
- I comandi da eseguire vanno scritti per macOS (zsh). Se lavoro da Windows te lo dico e passi a PowerShell.
- Alla fine di ogni risposta operativa: **riepilogo passo passo numerato**, con comandi pronti da copiare e, per ogni passo, cosa devo vedere.
- **Commit e push dei rami di lavoro** su GitHub: puoi farli da solo.
- **Nessun browser (nemmeno Chrome) senza chiedere**: solo ricerca e lettura web.
- **Prima di ogni push**: `git status` e controllo che tra i file inviati non ci sia nulla di privato.
- **Merge su `main` e pubblicazione su GitHub Pages: solo con il mio ok esplicito**, ogni volta. Un push su `main` pubblica: mai push diretti su `main`. Un hook (`.claude/hooks/conferma-push-main.py`) chiede conferma prima di ogni push su `main` o forzato: non aggirarlo.
- Una versione successiva si può preparare su rami non pubblicati mentre si aspetta il riscontro del procuratore sulla precedente, ma **non entra in `main` prima del suo riscontro e del mio ok**.
- Distingui quando serve: cosa hai **verificato**, cosa **deduci**, cosa **non sai**.
