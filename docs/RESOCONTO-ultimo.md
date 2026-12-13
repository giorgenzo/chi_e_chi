# Resoconto F6: integrazione V2 in `demo2/v2` (13/12/2026) — fermata al punto 5

**Merge**: i 5 rami F5 uniti senza conflitti. Test e build prima dei punti 3-4: 344 verdi, build ok; dopo: 345 verdi, build ok (solo l'avviso sui 500 kB).
**Fatto**: rifiniture «Per F6» (`e6f4e34`) e documenti (`997cfda`). Profilo e Rete dall'inizio: controllato nel codice, nessuna modifica; da provare sul telefono.
**Fermata**: `npm run classifica` rifiuta la Super League (revid 153798208): Sion ha 29 punti, ma con 9 V e 3 N sarebbero 30. Nessun file scritto.
**Dati**: invariati, data di riferimento 8/12, 11 cambi negli ultimi 7 giorni (conteggio di F5b). Generatore non rilanciato.
**Poi, con l'ok di Giorgio**: push di `demo2/v2` e anteprima in rete locale con i dati dell'8/12. `main` non toccato.
**Commit finale di `demo2/v2`**: quello che contiene questo resoconto.

**Dubbi**
1. Classifica da rilanciare (con `genera-dati`) quando la voce della Super League è corretta.
2. Serie D: lo script segnala (senza bloccarsi) Alessandria, 15 giocate ma V+N+P = 16.
