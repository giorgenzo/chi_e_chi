# F5a — Calcolo rete e confronto (`demo2/f5a-rete`, 13/12/2026)

**Fatto** (`src/domain/rete.ts`): legami da incarichi e carriera da calciatore; «come» breve («compagni di squadra», «DS e allenatore», «entrambi: scout», «DS/allenatore e scout»); Confronto con i ruoli in più (n. 54). Firme invariate. Test scritti prima del codice; 244 verdi, build ok. Su 50 club sintetici: Rete ~6 ms, Confronto ~9 ms.
**Non fatto:** nessuna schermata (F5d); `soloStandard` resta esportata ma non la usa più nessuno.
**Come provarlo:** `npx vitest run src/domain/rete.test.ts`. Con `npm run dev`, Confronto (segnaposto) conta anche i ruoli in più; le carriere arrivano con F5b.

**Per F6**
- Correggere i commenti che escludono i ruoli in più dal Confronto: `types.ts` (`fuoriStandard`) e `DemoDataService.test.ts` («confronto tra due persone dello stesso club»).
- Il testo di `come` è cambiato (prima «Direttore sportivo e Allenatore prima squadra»): controllare eventuali test di F5c/F5d che lo aspettano.

**Dubbio**
- In «DS e allenatore» il primo ruolo è della persona del Profilo (`mio`), ma sotto il nome del collegato può non capirsi. Raccomando: provarlo sul telefono e, se serve, la schermata lo compone da `mio` e `suo` («lui allenatore, l'altro DS»).
