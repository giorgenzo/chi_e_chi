# Resoconto: F4 unita in `demo2/v2` e decisione n. 54 (13/12/2026)

**Merge**: `--ff-only` riuscito, da `10cdb07` a `7a46b76`. **Test e build**: 236 verdi, build ok. `main` non toccato.
**Commit finale di `demo2/v2`**: quello che contiene questo resoconto (solo documenti, sopra `7a46b76`).
**Spec**: «Ruoli in più» punto 5; «Regole dei Cambi» (decise; data del vacante con `dal`; riepilogo con filtri resta *IPOTESI*, non era tra le conferme); «Dati in più per V2» (date relative alla data di riferimento). **Piano**: F4 unita, note in F5a e F5b.

**Dubbi**
1. Il codice esclude ancora i ruoli in più dal Confronto (`rete.ts` e il suo test, di F5a; commenti in `types.ts` e `DemoDataService.test`, condivisi). Raccomando: F5a corregge i primi due, F6 i commenti.
2. «Dati» nella spec dice ancora che le date degli incarichi sono «giorni fa» dall'apertura; `inizio` e `fine` sono invece date fisse. Raccomando: F5b le scrive relative alla data di riferimento e si corregge quella riga.
