# Resoconto: ascolto siti, prova girone E (21/12/2026), ramo `ascolto/girone-e`
**Fatto**: `npm run ascolto` (con `-- --dal`), fonti in `scripts/ascolto-fonti.json`, avvisi fuori dal repository. 10 club letti, 8 spenti, 0 saltati, 0 non raggiunti.
**Prova dal 01/11**: 277 notizie, 5 avvisi: Rondinella 2 e Terranuova 1 (cambi veri, i 3 noti); Ternana 1 (nomina vera, ma ruolo fuori organigramma); Siena 1 (falso allarme).
**Due lanci normali**: il primo legge 313 notizie (tutto ciò che i siti mostrano, anche di mesi prima); il secondo 0, nessun avviso ripetuto. Il primo ha scoperto un falso allarme (arrivo di giocatrici), poi corretto.
**Test**: 380 verdi, tipi e build ok (resta l'avviso sui 500 kB). Nessuna dipendenza nuova; `src/`, dati, workflow e hook intatti.
**Aggiunte mie**: sigle DS/DG; campo `ignora` per club con «Nuova» nel nome; date di Montevarchi dai dati nascosti nella pagina; `avvisi.md` conserva i lanci precedenti (il più recente in cima).
**Dubbi**: (1) Montevarchi dà solo i titoli: un cambio scritto solo nel testo si perde. (2) Ternana pubblica tanto: con `--dal` 8 pagine forse non arrivano al 01/11.
(3) Cambi persi: controllati solo i titoli della prima pagina di ogni sito (nessuno), non tutto il periodo. (4) Ruolo e «nuovo» nella stessa frase ma slegati danno ancora falsi allarmi.
