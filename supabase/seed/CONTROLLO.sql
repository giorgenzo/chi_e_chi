-- Generato da scripts/genera-seed-sql.ts (npm run genera-seed): non modificare a mano.
-- Da eseguire dopo la semina: ogni riga deve coincidere con la tabella di CONTEGGI.md.
-- Solo lettura.

select 'organizzazioni' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select id, nome, data_riferimento from public.organizzazioni where id = 'org-demo') t
union all
select 'paesi' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.paesi) t
union all
select 'competizioni' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.competizioni) t
union all
select 'gironi' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.competizione_id collate "C", t.id collate "C")) as md5
from (select * from public.gironi) t
union all
select 'ruoli' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.ruoli) t
union all
select 'club' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.club where organizzazione_id = 'org-demo') t
union all
select 'partecipazioni' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.club_id collate "C", t.stagione collate "C")) as md5
from (select * from public.partecipazioni where organizzazione_id = 'org-demo') t
union all
select 'classifiche' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.classifiche where organizzazione_id = 'org-demo') t
union all
select 'righe_classifica' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.classifica_id collate "C", t.club_id collate "C")) as md5
from (select * from public.righe_classifica where organizzazione_id = 'org-demo') t
union all
select 'persone' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.persone where organizzazione_id = 'org-demo') t
union all
select 'fonti' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.fonti where organizzazione_id = 'org-demo') t
union all
select 'incarichi' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.incarichi where organizzazione_id = 'org-demo') t
union all
select 'ruoli_vacanti' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.ruoli_vacanti where organizzazione_id = 'org-demo') t
union all
select 'periodi_calciatore' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id collate "C")) as md5
from (select * from public.periodi_calciatore where organizzazione_id = 'org-demo') t
union all
select 'membri' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.utente_id)) as md5
from (select * from public.membri where organizzazione_id = 'org-demo') t
union all
select 'registro_azioni' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id)) as md5
from (select * from public.registro_azioni where organizzazione_id = 'org-demo') t
union all
select 'proposte' as tabella, count(*) as righe,
  md5(string_agg(row_to_json(t)::text, E'\n' order by t.id)) as md5
from (select * from public.proposte where organizzazione_id = 'org-demo') t;
