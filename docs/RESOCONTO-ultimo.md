# Resoconto F4: contratto dati V2 (13/12/2026, ramo `demo2/f4-contratto-v2`)

**Passo 0**: `demo2/v2` aggiornato con `pull --ff-only` (`10cdb07`); le due regole sono già in `CLAUDE.md`, non toccato.
**Esito**: 236 test verdi (prima 197), `npm run build` ok, `npm run dev` risponde. Tocchi sulla barra **non provati** (nessun browser).
**Novità sui dati di oggi**: 12 cambi = 6 uscite, 3 nuovi incarichi (lecce, inter, roma), 3 vacanti (millesimo, imperia, celle-varazze), 0 cambi di ruolo (provato su caso finto).

**Firme nuove** (`DataService`): `dataRiferimento()` · `novita(filtri)` · `riepilogoSettimana(filtri)` · `opzioniNovita(filtri)` · `profilo(id)` · `cercaPersone(testo, {escludi})` · `grafoRete(id)` · `rete(id, filtro)` · `confronto(a, b)`; `fonte()` accetta anche `carriera`.

**File per fase** (dettaglio nel piano): F5a `domain/rete.ts` · F5b `scripts/`, JSON, `caricaDemo`, `formatoFile`, `coerenza` · F5c `Profilo.tsx`, `domain/profilo.ts`, scheda club e `RigaPersona` (tocco sul nome, oggi non collegato) · F5d `Rete.tsx`, `Confronto.tsx` · F5e `Novita.tsx`, `domain/novita.ts`. Il resto solo in F6.

**Toccati**: `App`, `DataService`, `DemoDataService`, `domain/{types,stagioni,etichette,index}`, `lib/navigazione`, `global.css`, `docs/`. Nuovi: `BarraNavigazione`, 4 schermate segnaposto, `domain/{indice,profilo,rete,novita,baseDiProva}`, `App.test`, `novita.test`, `rete.test`.
`DESIGN.md` non era tra i file consentiti: dice ancora «barra non c'è in V1» (da aggiornare in F6).

**Dubbi**
1. **Data di riferimento** = 08/12, quindi la settimana oggi è a zero, e rilanciando la classifica si sposta. Raccomando: F5b scrive le date dei cambi finti come «giorni prima della data di riferimento».
2. **Data di un vacante**: aggiunto `dal` facoltativo; senza, ultima uscita, poi verifica. Raccomando: F5b compila `dal`.
3. **Uscita + vacante** stesso giorno: ora contano due. Raccomando di tenerli (sono i «3 uscite, 4 vacanti» della spec).
4. **Ruoli in più nel Confronto**: esclusi come da `DEMO-SPEC`, ma §3.2 dei requisiti parla di confronto tra *club*. Raccomando di includerli tra persone; decidere prima di F5a.
5. **Cambio di ruolo** entro 30 giorni e Novità solo della stagione corrente: scelte mie. Raccomando di confermarle.
