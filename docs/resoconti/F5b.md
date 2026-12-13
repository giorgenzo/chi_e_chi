# Resoconto F5b: storico, carriere e cambi (ramo `demo2/f5b-dati`)

**Fatto**: Storico dal 2016-17 e carriere dal 1995-96; le 6 trame; 28 cambi nelle 4 settimane (11 negli ultimi 7 giorni, 4 tipi); date contate dalla data di riferimento; ogni Vacante ha `dal`; regole nuove in `coerenza.ts`. Persone, fonti e casi F3 invariati (cambiano solo i giorni di verifica di F3b). Coincidenze dei nomi con l'elenco di esclusione: **0**. 280 test e build verdi.
**Non fatto**: nessuna schermata (F5c-e). Nessun cambio di tipo necessario: i club solo storici sono club senza Partecipazione.
**Come provarlo** (dopo `npm run classifica`, sempre): `npm run genera-dati -- --escludi "<elenco privato>"`, poi `npm test`.
**Trame** (club di oggi): 1 DS e allenatore del Sassuolo; 2 DS Inter, allenatore U19 Borgosesia, allenatore Imperia; 3 allenatore Bra e scout Juventus; 4 DS e allenatore U21 Zurigo, allenatore Genoa; 5 nessun club; 6 allenatore Sanremese.
**Per F6**
- Spec «Dati»: `inizio`, `fine` e `dal` si contano dalla data di riferimento; «giorni fa» dall'apertura resta solo per la verifica.
- La build avvisa: pacchetto di 687 kB (141 compressi), oltre i 500 di Vite. Non blocca; raccomando di lasciarlo così per la demo.
**Dubbi**
1. 17 club solo nello Storico (Novara, Trento, Chievo, Brescia, Perugia, Modena, Reggiana, Vicenza, Piacenza, Triestina, Pro Vercelli, Casale, Winterthur, Aarau, Neuchâtel Xamax, Bellinzona, Sciaffusa): da confermare. Raccomando di tenerli.
2. Vacanti: ora 6, oltre i «2-4» di F2c; 3 sono recenti e servono a Novità. Raccomando di accettarli.
3. Ho cambiato anche `scripts/obiettivi-compilazione.json` (date di F3b diventate «giorni prima»): è in `scripts/`, fase F5b nel piano.
