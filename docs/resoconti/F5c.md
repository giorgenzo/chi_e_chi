# F5c: Profilo persona (`demo2/f5c-profilo`, 13/12/2026)

**Fatto**: Profilo come da spec (Oggi o Ultimo incarico, incarico attuale, Storico, carriera se c'è, anteprima Rete, «Confronta con…»); ogni voce apre la Fonte; club fuori demo solo testo. Nella scheda (anche nel «+N») il nome apre il Profilo; Vacante, «Prima: …» e Fonti discordanti aprono la Fonte. `npm test` 258 verdi, build ok; `domain/profilo.ts` invariato.
**Non fatto**: prova sul telefono o nel browser. Carriere e profili professionali provati solo con dati scritti nei test (nei dati di F4 non ce ne sono).
**Provare**: `npm run dev`; Esplora ▸ un club ▸ tocca un nome ▸ tocca una voce ▸ Indietro due volte. Ripeti da un nome nel «+N».

**Per F6**
- `DEMO-SPEC.md` («Scheda club»: il tocco sul nome e nell'elenco) e `DESIGN.md` («Riga persona», ultimo punto) parlano ancora della Fonte di V1: ora il nome apre il Profilo, salvo Fonti discordanti (decisione del committente).

**Dubbi**
1. Per i club della demo ho aggiunto nel Profilo una freccia che apre la scheda, separata dal tocco sulla voce (Fonte). Raccomando di tenerla.
2. Nel Profilo una voce con Fonti discordanti (raggiungibile dalla Rete) ha l'etichetta ma apre solo la sua fonte, non entrambe. Raccomando di lasciarla così.
