# F5d Rete e Confronto (`demo2/f5d-rete-confronto`)

**Fatto:** Rete per persona (club, stagioni, come; Tutti | Oggi con un incarico; tocco → Profilo); scelta della persona (solo persone, omonimi distinti dall'incarico); Confronto (club e stagioni in comune con i ruoli, conoscenze in comune, nessun punto in comune). Test in `src/screens/rete/`.
Scelte di schermata: stagioni di fila con stesso club e stesso "come" su una riga; filtro e testo cercato restano tornando indietro, senza passi in più.

**Non fatto:** prova visiva su browser e telefono (360px); Indietro e posizione di scorrimento non hanno test automatici (servono il DOM).

**Come provarlo:** `npm run dev`, poi `…/chi_e_chi/#/persona/p-0002/rete` e `…/chi_e_chi/#/confronto/p-0002`. Finché manca F5a il Confronto ignora i ruoli in più: può non mostrare punti in comune tra due persone collegate nella Rete.

**Per F6:** chiavi di cache in `dati.tsx` per profilo, rete e confronto (ora `f5d:profilo:`); unire il testo "Oggi / Ultimo incarico" con quello di F5c (`rete/testi.ts`); aggiungere Rete e Confronto a `DESIGN.md`.

**Dubbi:** 1) Con le frasi di F5a, controllare che in Confronto si capisca chi è "lui" (riga "Con Nome"): se no, frasi con i cognomi. 2) Con centinaia di righe la Rete si disegna tutta insieme: provare sul telefono con i dati di F5b e solo se scatta aggiungere "Mostra altre".
