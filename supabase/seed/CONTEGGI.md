# Conteggi e impronte attesi dopo la semina

Generato da `npm run genera-seed`: non modificare a mano.

Si applicano in ordine i 14 file `NN-nome.sql`, dopo le migrazioni, una sola volta.
Poi si esegue `CONTROLLO.sql` e si confrontano righe e md5 con questa tabella («vuoto» = md5 NULL).
Impronte misurate su PostgreSQL 17.

| Tabella | Righe | md5 |
|---|---:|---|
| `organizzazioni` | 1 | `a0dc6d12b1815f4a395c6e36ddffe832` |
| `paesi` | 3 | `2090954041a2a2959bdc9c28dbd853c8` |
| `competizioni` | 3 | `9327317109d88dcd61ceaafa0157fd0f` |
| `gironi` | 9 | `ca2f82ae0f33f5aa4745f2b8e25b0308` |
| `ruoli` | 15 | `8e857dc910e7b2eb34bbc16de2b5724f` |
| `club` | 67 | `834b9a7a07b351b3cbaf23e472874f36` |
| `partecipazioni` | 50 | `ab177a29ce3c8dedd9cf6e585915f0bb` |
| `classifiche` | 3 | `6a8a0363d2dd55f738a08ce76738ab2f` |
| `righe_classifica` | 50 | `b097ab973b08e950afb304f291236494` |
| `persone` | 468 | `e0bf5617fe40c95c957995e662316e04` |
| `fonti` | 297 | `0fbe98adf8935a22bfbb1fc5d04839b7` |
| `incarichi` | 1146 | `fda7cb29e731dc57aee65a71f84da319` |
| `ruoli_vacanti` | 6 | `c1f56550588759af5f03a43482e851b0` |
| `periodi_calciatore` | 627 | `287fba9d7f7b19425043a016d1905aec` |
| `membri` | 0 | vuoto |
| `registro_azioni` | 0 | vuoto |
| `proposte` | 0 | vuoto |
