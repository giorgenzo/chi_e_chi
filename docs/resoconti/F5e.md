# F5e Novità: resoconto (13/12/2026, ramo `demo2/f5e-novita`)

**Fatto:** elenco dei cambi (icona, persona, ruolo, club, fonte e data), riepilogo degli ultimi 7 giorni, filtri paese/competizione/girone/ruolo, «Chi conosce?», stato vuoto; filtri e posizione ritrovati al ritorno. `novita.ts` invariato. `npm test` (255) e `npm run build` verdi.
**Non fatto / non provato:** nessuna prova nel browser: testi a 360px, menu dei filtri, tocchi, Indietro e posizione li prova Giorgio in F6.
**Come provarlo:** `npm run dev`, voce «Novità»; filtrare per Svizzera o Girone A; aprire persona, club, fonte, «Chi conosce?» e tornare con Indietro.
**Per F6:**
- Controllare che Profilo e Rete si aprano dall'inizio anche partendo da una Novità già scorsa.
- Aggiungere in `DESIGN.md` la voce Novità (card del cambio, filtri, riepilogo).

**Dubbi:**
1. Il riepilogo conta per tipo («2 nuovi incarichi»), non per ruolo («7 nuovi DS» della spec): lo terrei così, con il filtro Ruolo i conteggi sono di quel ruolo.
2. Accanto al nome della fonte c'è la data del cambio (la verifica sta nel pannello Fonte): la terrei così.
3. Senza competizione scelta il filtro Ruolo ha «Allenatore squadra giovanile principale» e «Allenatore squadra giovanile», troppo simili: rinominerei la seconda «Allenatore altre squadre giovanili» (solo nel filtro).
