# Resoconto: riga «Nessun dato» e merge di F3c-F3e in demo2/v2 (12/12/2026)

**Riga**: «Nessun dato per questa sezione» nelle tab senza ruoli (oggi solo Settore giovanile di Alessandria, Ligorna, Millesimo, Saluzzo: controllato sui dati demo). Commit `4b312ec` su `demo2/f3e-ruoli-propri`.
**Prima del merge**: f3e 197 test verdi e build ok; `demo2/v2` (`a274492`) 161 test verdi e build ok.
**Dopo il merge**: 197 test verdi e build ok. Nessun conflitto.
**`demo2/v2`**: merge `eac0415`, poi il commit di piano e resoconto. `main` non toccato, niente pubblicazione. Non provato a schermo (nessun browser).

**Dubbi**
1. `demo2/v2` è aperto nell'altro worktree: il merge è stato fatto da qui, quindi là serve `git pull --ff-only`.
2. La riga compare in qualsiasi tab vuota, anche Prima squadra (nella demo non succede). Raccomando di lasciarla così.
3. La V1 pubblicata mostra ancora «Non trovato». Raccomando di dire al procuratore che in V2 sparisce per scelta.
