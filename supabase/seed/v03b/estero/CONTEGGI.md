# Conteggi attesi dopo i club esteri

Generato da `npm run genera-seed`: non modificare a mano.

Dopo le migrazioni 0001-0005, la semina di v0.3a e l’aggiunta di v0.3b, si applicano in ordine i 2 file
`NN-nome.sql`. Inseriscono soltanto (`on conflict do nothing`): si possono rilanciare.

| Tabella | Righe inserite | Totale dopo |
|---|---:|---:|
| `paesi` | 9 | 12 |
| `competizioni` | 8 | 13 |
| `club` | 142 | 423 |
| `partecipazioni` | 142 | 416 |

I totali valgono per un database che ha solo quelle semine. Su uno già in uso si controlla che ogni
tabella cresca delle righe inserite. Per contare:

```sql
select 'paesi' as tabella, count(*) from public.paesi
union all
select 'competizioni' as tabella, count(*) from public.competizioni
union all
select 'club' as tabella, count(*) from public.club where organizzazione_id = 'org-demo'
union all
select 'partecipazioni' as tabella, count(*) from public.partecipazioni where organizzazione_id = 'org-demo';
```
