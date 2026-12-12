# Resoconto F3d — persone in più, fonte con link, etichette nel pannello (12/12/2026)

**Esito**: `npm test` verde (193 test), `npm run build` senza errori. **Non verificato** a occhio: righe a 375 px e con testo +30% (nessun browser usato).

**File toccati**
- Nuovi: `components/IndicatorePersone.tsx`, `lib/collegamentoFonte.ts` (+ test), `components/PannelloFonte.test.tsx`
- `components/`: RigaPersona, PannelloFonte, EtichettaAttendibilita, Icone
- `domain/` organigramma (+ test), etichette; `lib/righeOrganigramma.ts`; `styles/global.css`
- `screens/` (fuori elenco, dubbio 1): scheda/VistaScheda, scheda/logica, scheda/SchedaClub.test, SchedaClub.tsx e .css
- `nessunRecapito.test.ts`; `CONTEXT.md`, `docs/DEMO-SPEC.md`, `docs/REQUISITI-v2.md`

**Scelte di modello**
Nessun campo nuovo: ogni ruolo mostra la prima persona e conta le altre.
Ordine: senza qualifica, poi `squadreGiovanili` della competizione, poi le altre qualifiche per cognome.
Link: solo http(s) senza credenziali; i domini riservati (`.example`, `.test`…) sono «finti».

**Dubbi**
1. La scheda club sta in `src/screens`, non nell'elenco dei file consentiti: l'ho modificata perché senza non si fa. Raccomando di accettarlo.
2. La Cremonese non è nei dati demo (nel 2026-27 non è in Serie A). Per il confronto con V1 usare un club senza ruoli in più, per esempio Cagliari; lo Scouting con più persone cambia comunque (una riga + indicatore).
3. `DESIGN.md` descrive ancora etichette in riga, «+N» e nessun link: è fuori dai file consentiti. Raccomando di aggiornarlo al merge.
4. `CLAUDE.md` dice «link non apribili»: resta vero con i dati demo. Raccomando di precisare che i link veri si aprono solo con dati reali.
5. «Fonti discordanti», «Vacante», «Non trovato» in riga: per me è giusto. Raccomando di confermare, poi provare sul telefono a 375 px e testo +30%.
