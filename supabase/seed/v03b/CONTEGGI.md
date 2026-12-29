# Conteggi attesi dopo l’aggiunta di v0.3b (club reali)

Generato da `npm run genera-seed`: non modificare a mano.

Si parte da un database con la sola semina di v0.3a. Si applicano in ordine i 3 file `NN-nome.sql`,
che inseriscono soltanto (`on conflict do nothing`), e poi `90-AGGIORNA-gironi.sql`, che **modifica**
8 gironi già presenti. Poi si esegue `CONTROLLO.sql`. Le altre tabelle non cambiano.

| Tabella | Righe inserite | Totale dopo |
|---|---:|---:|
| `competizioni` | 2 | 5 |
| `gironi` | 3 | 12 |
| `club` | 214 | 281 |
| `partecipazioni` | 224 | 274 |
| `classifiche` | 10 | 13 |
| `righe_classifica` | 188 | 238 |

Gironi inclusi dopo l’aggiornamento: 12.

`91-ruoli.sql` è un passo a parte, **dopo la migrazione 0005**, e si può rilanciare: questi conteggi non lo riguardano.
