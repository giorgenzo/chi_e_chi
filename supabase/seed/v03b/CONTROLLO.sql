-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Solo lettura.

select 'competizioni' as tabella, count(*) as righe from public.competizioni
union all
select 'gironi' as tabella, count(*) as righe from public.gironi
union all
select 'club' as tabella, count(*) as righe from public.club where organizzazione_id = 'org-demo'
union all
select 'partecipazioni' as tabella, count(*) as righe from public.partecipazioni where organizzazione_id = 'org-demo'
union all
select 'classifiche' as tabella, count(*) as righe from public.classifiche where organizzazione_id = 'org-demo'
union all
select 'righe_classifica' as tabella, count(*) as righe from public.righe_classifica where organizzazione_id = 'org-demo'
union all
select 'gironi inclusi', count(*) from public.gironi where incluso;
