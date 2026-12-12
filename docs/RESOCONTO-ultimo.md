# Resoconto F3e: niente «Non trovato», patron e co-presidenti ruoli propri (12/12/2026)

**Esito**: `npm test` verde (196 test), `npm run build` senza errori. **Non verificato** a occhio (nessun browser).

**File toccati**
- Dati: `struttura.json`; `generati.json` rigenerato con l'elenco di esclusione (cambiano solo i 4 incarichi di patron/co-presidenti)
- `domain/` types, organigramma; `lib/righeOrganigramma`; `data/` coerenza, DataService; `styles/global.css`
- `components/RigaPersona`; `screens/` SchedaClub, scheda/VistaScheda e logica; `scripts/` generatore, obiettivi; test
- `DEMO-SPEC.md`, `DESIGN.md`; in più `CONTEXT.md` e `REQUISITI-v2.md`, che dicevano il contrario

**Scelte**
Patron e Co-presidente sono ruoli con `inRigaDi: presidente`; in elenco prima i Co-presidenti.
`soloSePresente` è diventato `fuoriStandard`: ora tutti i ruoli compaiono solo se hanno dati.
Con Presidente Vacante la riga resta «Presidente · Vacante», con patron e co-presidenti nel «+N».

**Dubbi**
1. **Tab Settore giovanile vuota** in 4 club di Serie D: Alessandria, Ligorna, Millesimo, Saluzzo (nessuna Prima squadra vuota). Raccomando una riga «Nessun dato per questa sezione».
2. **Obiettivi Scouting**: contano i club con almeno un nome, non i «Non trovato». Il resto ora sparisce: senza Scouting (in entrambe le tab) Serie A 7 su 20, Serie D 15 su 18, Super League 4 su 12. Raccomando di non alzare le quote.
3. Un ruolo con solo un incarico concluso, senza Vacante, non compare e si perde il «Prima: …». Nella demo non capita. Raccomando di rivederlo con i dati reali.
4. `PIANO-DEMO-2.md` cita ancora «Non trovato» (fuori dall'istruzione). Raccomando di aggiornarlo al merge.
5. La V1 pubblicata mostra «Non trovato». Raccomando di dire al procuratore che è una scelta, non un dato perso.
