-- Test delle regole RLS. Si esegue dal connettore come `postgres`, tutto insieme.
-- Crea dati di prova in due organizzazioni, finisce con rollback e non lascia niente.
-- Se una regola è sbagliata si ferma con un errore «RLS …»; se va tutto bene l'ultima riga lo dice.
-- Funziona con o senza la semina.
-- Le sessioni di prova hanno `aal2` (password e 2FA), salvo dove il caso dice altro: con `aal1` o senza `aal`
-- nel JWT (solo password) il database non deve dare né accettare niente (0003_aal2.sql, casi 8 e 9).

begin;

-- ---------------------------------------------------------------------------
-- Dati di prova (stessi id nelle due organizzazioni, per provare le chiavi in coppia)
-- ---------------------------------------------------------------------------

insert into auth.users (id) values
  ('00000000-0000-4000-8000-00000000000a'),  -- Admin di A
  ('00000000-0000-4000-8000-00000000000c'),  -- Collaboratore di A
  ('00000000-0000-4000-8000-00000000000d'),  -- revocato di A
  ('00000000-0000-4000-8000-00000000000e'),  -- invitato di A
  ('00000000-0000-4000-8000-00000000000b'),  -- Admin di B
  ('00000000-0000-4000-8000-00000000000f');  -- non membro

insert into public.organizzazioni (id, nome) values ('prova-a', 'Prova A'), ('prova-b', 'Prova B');

insert into public.membri (organizzazione_id, utente_id, ruolo, stato) values
  ('prova-a', '00000000-0000-4000-8000-00000000000a', 'admin', 'attivo'),
  ('prova-a', '00000000-0000-4000-8000-00000000000c', 'collaboratore', 'attivo'),
  ('prova-a', '00000000-0000-4000-8000-00000000000d', 'admin', 'revocato'),
  ('prova-a', '00000000-0000-4000-8000-00000000000e', 'admin', 'invitato'),
  ('prova-b', '00000000-0000-4000-8000-00000000000b', 'admin', 'attivo');

insert into public.paesi (id, nome, ordine) values ('prova-paese', 'Paese di prova', 99);
insert into public.competizioni (id, paese_id, nome, livello, squadra_giovanile_principale)
  values ('prova-comp', 'prova-paese', 'Competizione di prova', 1, 'U19');
insert into public.gironi (competizione_id, id, nome, incluso) values ('prova-comp', 'A', 'Girone A', true);
insert into public.ruoli (id, nome, area, multiplo, ordine)
  values ('prova-ruolo', 'Ruolo di prova', 'prima-squadra', false, 99);

insert into public.club (organizzazione_id, id, nome, citta, paese_id)
  select o, 'c1', 'Club di prova', 'Città', 'prova-paese' from unnest(array['prova-a', 'prova-b']) o;
insert into public.persone (organizzazione_id, id, nome, cognome)
  select o, 'p1', 'Nome', 'Di Prova' from unnest(array['prova-a', 'prova-b']) o;
insert into public.fonti (organizzazione_id, id, nome, tipo)
  select o, 'f1', 'Conferma di prova', 'conferma-interna' from unnest(array['prova-a', 'prova-b']) o;
insert into public.incarichi
  (organizzazione_id, id, persona_id, club_id, ruolo_id, dalla, fonte_id, verificato_il, attendibilita)
  select o, 'i1', 'p1', 'c1', 'prova-ruolo', '2026-27', 'f1', date '2026-12-01', 'alta'
  from unnest(array['prova-a', 'prova-b']) o;
insert into public.ruoli_vacanti (organizzazione_id, id, club_id, ruolo_id, stagione, fonte_id, verificato_il)
  select o, 'v1', 'c1', 'prova-ruolo', '2026-27', 'f1', date '2026-12-01' from unnest(array['prova-a', 'prova-b']) o;
insert into public.periodi_calciatore
  (organizzazione_id, id, persona_id, club_id, dalla, alla, fonte_id, verificato_il, attendibilita)
  select o, 'k1', 'p1', 'c1', '2000-01', '2001-02', 'f1', date '2026-12-01', 'media'
  from unnest(array['prova-a', 'prova-b']) o;
insert into public.partecipazioni (organizzazione_id, club_id, competizione_id, stagione, girone_id)
  select o, 'c1', 'prova-comp', '2026-27', 'A' from unnest(array['prova-a', 'prova-b']) o;
insert into public.classifiche
  (organizzazione_id, id, competizione_id, stagione, girone_id, fonte, titolo, url, data_versione, licenza, licenza_url)
  select o, 'cl1', 'prova-comp', '2026-27', 'A', 'Prova', 'Prova', 'prova', date '2026-12-01', 'Prova', 'prova'
  from unnest(array['prova-a', 'prova-b']) o;
insert into public.righe_classifica (organizzazione_id, classifica_id, club_id, posizione, punti, giocate)
  select o, 'cl1', 'c1', 1, 3, 1 from unnest(array['prova-a', 'prova-b']) o;
insert into public.proposte (organizzazione_id, id, tipo, contenuto, attendibilita, creata_da)
  values
    ('prova-a', '00000000-0000-4000-8000-0000000000a1', 'uscita', '{"prima": {}, "dopo": {}}',
      'da-verificare', '00000000-0000-4000-8000-00000000000a'),
    ('prova-b', '00000000-0000-4000-8000-0000000000b1', 'uscita', '{"prima": {}, "dopo": {}}',
      'alta', '00000000-0000-4000-8000-00000000000b');
insert into public.registro_azioni (organizzazione_id, azione) values ('prova-a', 'prova'), ('prova-b', 'prova');

-- ---------------------------------------------------------------------------
-- Attrezzi del test (spariscono con la sessione)
-- ---------------------------------------------------------------------------

create function pg_temp.tabelle_pubbliche() returns setof text language sql as $$
  select c.relname::text from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
  order by 1
$$;

create function pg_temp.di_organizzazione() returns text[] language sql as $$
  select array['club', 'persone', 'fonti', 'incarichi', 'ruoli_vacanti', 'periodi_calciatore',
    'partecipazioni', 'classifiche', 'righe_classifica']
$$;

-- `livello` come nel JWT di Supabase: 'aal1' (solo password) o 'aal2' (password e 2FA).
create function pg_temp.accedi(utente text, livello text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', utente, 'role', 'authenticated', 'aal', livello)::text, true);
end
$$;

-- Un JWT senza la claim `aal` (per esempio un token vecchio): vale come non verificato.
create function pg_temp.accedi_senza_aal(utente text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', utente, 'role', 'authenticated')::text, true);
end
$$;

create function pg_temp.attese(caso text, interrogazione text, n bigint) returns void language plpgsql as $$
declare trovate bigint;
begin
  execute 'select count(*) from (' || interrogazione || ') q' into trovate;
  if trovate <> n then
    raise exception 'RLS %: «%» dà % righe, attese %', caso, interrogazione, trovate, n;
  end if;
end
$$;

-- Nessuna riga leggibile: o il permesso è negato, o le regole non lasciano passare niente.
create function pg_temp.niente(caso text, tabella text) returns void language plpgsql as $$
begin
  perform pg_temp.attese(caso, format('select * from public.%I', tabella), 0);
exception when insufficient_privilege then
  null;
end
$$;

-- La scrittura deve essere rifiutata, o non toccare nessuna riga.
create function pg_temp.vietato(caso text, comando text) returns void language plpgsql as $$
declare toccate bigint;
begin
  execute comando;
  get diagnostics toccate = row_count;
  if toccate > 0 then
    raise exception 'RLS %: «%» ha scritto % righe', caso, comando, toccate;
  end if;
exception when insufficient_privilege then
  null;
end
$$;

create function pg_temp.riesce(caso text, comando text, n bigint) returns void language plpgsql as $$
declare toccate bigint;
begin
  execute comando;
  get diagnostics toccate = row_count;
  if toccate <> n then
    raise exception 'RLS %: «%» ha scritto % righe, attese %', caso, comando, toccate, n;
  end if;
end
$$;

-- Inserimento, modifica e cancellazione su ogni tabella del catalogo e su `organizzazioni`.
create function pg_temp.nessuna_scrittura(caso text) returns void language plpgsql as $$
declare
  comando text;
  t record;
begin
  foreach comando in array array[
    $q$insert into public.organizzazioni (id, nome) values ('x', 'x')$q$,
    $q$insert into public.paesi (id, nome, ordine) values ('x', 'x', 1)$q$,
    $q$insert into public.competizioni (id, paese_id, nome, livello, squadra_giovanile_principale)
       values ('x', 'prova-paese', 'x', 1, 'x')$q$,
    $q$insert into public.gironi (competizione_id, id, nome, incluso) values ('prova-comp', 'x', 'x', true)$q$,
    $q$insert into public.ruoli (id, nome, area, multiplo, ordine) values ('x', 'x', 'prima-squadra', false, 1)$q$,
    $q$insert into public.club (organizzazione_id, id, nome, citta, paese_id)
       values ('prova-a', 'x', 'x', 'x', 'prova-paese')$q$,
    $q$insert into public.persone (organizzazione_id, id, nome, cognome) values ('prova-a', 'x', 'x', 'x')$q$,
    $q$insert into public.fonti (organizzazione_id, id, nome, tipo) values ('prova-a', 'x', 'x', 'conferma-interna')$q$,
    $q$insert into public.incarichi
       (organizzazione_id, id, persona_id, club_id, ruolo_id, dalla, fonte_id, verificato_il, attendibilita)
       values ('prova-a', 'x', 'p1', 'c1', 'prova-ruolo', '2026-27', 'f1', date '2026-12-01', 'alta')$q$,
    $q$insert into public.ruoli_vacanti
       (organizzazione_id, id, club_id, ruolo_id, stagione, fonte_id, verificato_il)
       values ('prova-a', 'x', 'c1', 'prova-ruolo', '2026-27', 'f1', date '2026-12-01')$q$,
    $q$insert into public.periodi_calciatore
       (organizzazione_id, id, persona_id, club_id, dalla, alla, fonte_id, verificato_il, attendibilita)
       values ('prova-a', 'x', 'p1', 'c1', '2000-01', '2000-01', 'f1', date '2026-12-01', 'alta')$q$,
    $q$insert into public.partecipazioni (organizzazione_id, club_id, competizione_id, stagione)
       values ('prova-a', 'c1', 'prova-comp', '2025-26')$q$,
    $q$insert into public.classifiche
       (organizzazione_id, id, competizione_id, stagione, fonte, titolo, url, data_versione, licenza, licenza_url)
       values ('prova-a', 'x', 'prova-comp', '2025-26', 'x', 'x', 'x', date '2026-12-01', 'x', 'x')$q$,
    $q$insert into public.righe_classifica (organizzazione_id, classifica_id, club_id, posizione, punti, giocate)
       values ('prova-a', 'cl1', 'c1', 2, 0, 0)$q$,
    $q$insert into public.registro_azioni (organizzazione_id, azione) values ('prova-a', 'x')$q$
  ] loop
    perform pg_temp.vietato(caso, comando);
  end loop;

  for t in
    select * from (values
      ('organizzazioni', 'nome'), ('paesi', 'nome'), ('competizioni', 'nome'), ('gironi', 'nome'),
      ('ruoli', 'nome'), ('club', 'nome'), ('persone', 'nome'), ('fonti', 'nome'),
      ('incarichi', 'qualifica'), ('ruoli_vacanti', 'nota'), ('periodi_calciatore', 'alla'),
      ('partecipazioni', 'stagione'), ('classifiche', 'titolo'), ('righe_classifica', 'punti'),
      ('registro_azioni', 'azione')
    ) as v(tabella, colonna)
  loop
    perform pg_temp.vietato(caso, format('update public.%I set %I = %I', t.tabella, t.colonna, t.colonna));
    perform pg_temp.vietato(caso, format('delete from public.%I', t.tabella));
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Controlli sulla struttura (come postgres)
-- ---------------------------------------------------------------------------

do $$
declare nome text;
begin
  select c.relname into nome from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity limit 1;
  if nome is not null then raise exception 'RLS struttura: % senza RLS', nome; end if;

  for nome in select * from pg_temp.tabelle_pubbliche() loop
    if has_any_column_privilege('anon', format('public.%I', nome), 'select, insert, update')
      or has_table_privilege('anon', format('public.%I', nome), 'delete, truncate') then
      raise exception 'RLS struttura: anon ha un privilegio su %', nome;
    end if;
    if has_table_privilege('authenticated', format('public.%I', nome), 'delete, truncate') then
      raise exception 'RLS struttura: authenticated può cancellare da %', nome;
    end if;
    if nome not in ('membri', 'proposte')
      and has_any_column_privilege('authenticated', format('public.%I', nome), 'insert, update') then
      raise exception 'RLS struttura: authenticated può scrivere in %', nome;
    end if;
  end loop;

  select p.proname into nome from pg_catalog.pg_proc p
  join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'privato' and has_function_privilege('anon', p.oid, 'execute') limit 1;
  if nome is not null then raise exception 'RLS struttura: anon può eseguire privato.%', nome; end if;
  if has_schema_privilege('anon', 'privato', 'usage') then
    raise exception 'RLS struttura: anon usa lo schema privato';
  end if;

  -- Le funzioni da cui passano tutte le regole pretendono `aal2` (0003).
  for nome in values ('organizzazioni_da_membro'), ('organizzazioni_da_admin') loop
    if not exists (
      select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'privato' and p.proname = nome and p.prosrc like '%aal2%'
    ) then
      raise exception 'RLS struttura: privato.% non controlla aal2', nome;
    end if;
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- 1. anon non legge nessuna tabella
-- ---------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
do $$
declare nome text;
begin
  for nome in select * from pg_temp.tabelle_pubbliche() loop
    perform pg_temp.niente('1 (anon)', nome);
  end loop;
  perform pg_temp.nessuna_scrittura('1 (anon)');
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 2. Utente autenticato non membro
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.accedi('00000000-0000-4000-8000-00000000000f');
do $$
declare nome text;
begin
  for nome in select * from pg_temp.tabelle_pubbliche() loop
    perform pg_temp.niente('2 (non membro)', nome);
  end loop;
  perform pg_temp.nessuna_scrittura('2 (non membro)');
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 3 e 4. Collaboratore e Admin attivi: leggono solo A, non scrivono nel catalogo
-- ---------------------------------------------------------------------------

set local role authenticated;
do $$
declare
  nome text;
  caso text;
  utente text;
begin
  for caso, utente in values
    ('3 (Collaboratore)', '00000000-0000-4000-8000-00000000000c'),
    ('4 (Admin)', '00000000-0000-4000-8000-00000000000a')
  loop
    perform pg_temp.accedi(utente);
    foreach nome in array pg_temp.di_organizzazione() loop
      perform pg_temp.attese(caso, format('select * from public.%I', nome), 1);
      perform pg_temp.attese(caso, format('select * from public.%I where organizzazione_id = ''prova-a''', nome), 1);
    end loop;
    perform pg_temp.attese(caso, 'select * from public.organizzazioni', 1);
    perform pg_temp.attese(caso, $q$select * from public.paesi where id = 'prova-paese'$q$, 1);
    perform pg_temp.attese(caso, $q$select * from public.competizioni where id = 'prova-comp'$q$, 1);
    perform pg_temp.attese(caso, $q$select * from public.gironi where competizione_id = 'prova-comp'$q$, 1);
    perform pg_temp.attese(caso, $q$select * from public.ruoli where id = 'prova-ruolo'$q$, 1);
    perform pg_temp.niente(caso, 'registro_azioni');
    perform pg_temp.nessuna_scrittura(caso);
  end loop;
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 5. Membro revocato (e invitato): non legge niente, solo la propria riga di `membri`
-- ---------------------------------------------------------------------------

set local role authenticated;
do $$
declare
  nome text;
  caso text;
  utente text;
begin
  for caso, utente in values
    ('5 (revocato)', '00000000-0000-4000-8000-00000000000d'),
    ('5 (invitato)', '00000000-0000-4000-8000-00000000000e')
  loop
    perform pg_temp.accedi(utente);
    for nome in select * from pg_temp.tabelle_pubbliche() loop
      if nome <> 'membri' then perform pg_temp.niente(caso, nome); end if;
    end loop;
    perform pg_temp.attese(caso, 'select * from public.membri', 1);
    perform pg_temp.nessuna_scrittura(caso);
    -- Non si riattiva da solo.
    perform pg_temp.vietato(caso, $q$update public.membri set stato = 'attivo'$q$);
    perform pg_temp.vietato(caso, $q$insert into public.proposte (organizzazione_id, tipo, contenuto)
      values ('prova-a', 'uscita', '{"prima": {}, "dopo": {}}')$q$);
  end loop;
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 6. Proposte: il Collaboratore no, l'Admin sì. E `membri`.
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.accedi('00000000-0000-4000-8000-00000000000c');
do $$
declare caso text := '6 (Collaboratore)';
begin
  perform pg_temp.niente(caso, 'proposte');
  perform pg_temp.vietato(caso, $q$insert into public.proposte (organizzazione_id, tipo, contenuto)
    values ('prova-a', 'uscita', '{"prima": {}, "dopo": {}}')$q$);
  perform pg_temp.vietato(caso, $q$update public.proposte set nota = 'x'$q$);
  perform pg_temp.vietato(caso, 'delete from public.proposte');
  perform pg_temp.attese(caso, 'select * from public.membri', 1);
  perform pg_temp.vietato(caso, $q$update public.membri set ruolo = 'admin'$q$);
  perform pg_temp.vietato(caso, 'delete from public.membri');
end
$$;

select pg_temp.accedi('00000000-0000-4000-8000-00000000000a');
do $$
declare
  caso text := '6 (Admin)';
  nuova text := $q$'00000000-0000-4000-8000-0000000000a2'$q$;
begin
  perform pg_temp.attese(caso, 'select * from public.proposte', 1);
  perform pg_temp.riesce(caso, format($q$insert into public.proposte (organizzazione_id, id, tipo, contenuto, fonte)
    values ('prova-a', %s, 'nuovo-incarico', '{"prima": null, "dopo": {}}', '{"tipo": "conferma-interna"}')$q$, nuova), 1);
  perform pg_temp.attese(caso, format($q$select * from public.proposte where id = %s
    and stato = 'in-attesa' and creata_da = '00000000-0000-4000-8000-00000000000a'$q$, nuova), 1);
  -- Chi l'ha creata e chi l'ha decisa non si scelgono; «approvata» non si scrive dal client.
  perform pg_temp.vietato(caso, $q$insert into public.proposte (organizzazione_id, tipo, contenuto, creata_da)
    values ('prova-a', 'uscita', '{"prima": {}, "dopo": {}}', '00000000-0000-4000-8000-00000000000b')$q$);
  perform pg_temp.vietato(caso, $q$insert into public.proposte (organizzazione_id, tipo, contenuto, stato)
    values ('prova-a', 'uscita', '{"prima": {}, "dopo": {}}', 'approvata')$q$);
  perform pg_temp.vietato(caso, format($q$update public.proposte set stato = 'approvata' where id = %s$q$, nuova));
  perform pg_temp.vietato(caso, format($q$update public.proposte set decisa_da = creata_da where id = %s$q$, nuova));
  perform pg_temp.riesce(caso, format($q$update public.proposte set stato = 'scartata' where id = %s$q$, nuova), 1);
  perform pg_temp.attese(caso, format($q$select * from public.proposte where id = %s
    and decisa_da = '00000000-0000-4000-8000-00000000000a' and decisa_il is not null$q$, nuova), 1);
  perform pg_temp.vietato(caso, format($q$update public.proposte set stato = 'in-attesa' where id = %s$q$, nuova));
  perform pg_temp.vietato(caso, 'delete from public.proposte');

  -- Membri: vede la sua organizzazione, cambia solo ruolo e stato, non invita e non cancella.
  perform pg_temp.attese(caso, 'select * from public.membri', 4);
  perform pg_temp.vietato(caso, $q$update public.membri set organizzazione_id = 'prova-b'
    where utente_id = '00000000-0000-4000-8000-00000000000c'$q$);
  perform pg_temp.vietato(caso, $q$update public.membri set utente_id = '00000000-0000-4000-8000-00000000000f'
    where utente_id = '00000000-0000-4000-8000-00000000000c'$q$);
  perform pg_temp.vietato(caso, $q$update public.membri set stato = 'revocato' where organizzazione_id = 'prova-b'$q$);
  perform pg_temp.vietato(caso, $q$insert into public.membri (organizzazione_id, utente_id, ruolo)
    values ('prova-a', '00000000-0000-4000-8000-00000000000f', 'admin')$q$);
  perform pg_temp.vietato(caso, 'delete from public.membri');
  perform pg_temp.riesce(caso, $q$update public.membri set stato = 'revocato'
    where utente_id = '00000000-0000-4000-8000-00000000000c'$q$, 1);
  perform pg_temp.attese(caso, $q$select * from public.membri
    where utente_id = '00000000-0000-4000-8000-00000000000c' and revocato_il is not null$q$, 1);
end
$$;

-- La revoca appena fatta vale subito sulle letture.
select pg_temp.accedi('00000000-0000-4000-8000-00000000000c');
do $$
begin
  perform pg_temp.niente('5 (appena revocato)', 'club');
  perform pg_temp.niente('5 (appena revocato)', 'paesi');
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 7. Admin di un'altra organizzazione: non vede e non tocca la prima
-- ---------------------------------------------------------------------------

set local role authenticated;
select pg_temp.accedi('00000000-0000-4000-8000-00000000000b');
do $$
declare
  nome text;
  caso text := '7 (altra organizzazione)';
begin
  foreach nome in array pg_temp.di_organizzazione() || array['proposte', 'membri'] loop
    perform pg_temp.attese(caso, format('select * from public.%I', nome), 1);
    perform pg_temp.attese(caso, format('select * from public.%I where organizzazione_id <> ''prova-b''', nome), 0);
  end loop;
  perform pg_temp.attese(caso, $q$select * from public.organizzazioni where id <> 'prova-b'$q$, 0);
  perform pg_temp.vietato(caso, $q$insert into public.proposte (organizzazione_id, tipo, contenuto)
    values ('prova-a', 'uscita', '{"prima": {}, "dopo": {}}')$q$);
  perform pg_temp.vietato(caso, $q$update public.proposte set nota = 'x' where organizzazione_id = 'prova-a'$q$);
  perform pg_temp.vietato(caso, $q$update public.membri set ruolo = 'collaboratore' where organizzazione_id = 'prova-a'$q$);
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 8. Sessione `aal1` (solo password): Admin e Collaboratore attivi non leggono e non scrivono niente.
--    Con `aal2` leggono come prima (casi 3, 4, 6 e 7); qui si prova anche il passaggio da aal1 ad aal2.
-- ---------------------------------------------------------------------------

-- Il Collaboratore revocato nel caso 6 torna attivo (come postgres): senza, il caso non proverebbe l'`aal`.
update public.membri set stato = 'attivo' where utente_id = '00000000-0000-4000-8000-00000000000c';

set local role authenticated;
do $$
declare
  nome text;
  caso text;
  utente text;
begin
  for caso, utente in values
    ('8 (Collaboratore aal1)', '00000000-0000-4000-8000-00000000000c'),
    ('8 (Admin aal1)', '00000000-0000-4000-8000-00000000000a'),
    ('8 (Admin B aal1)', '00000000-0000-4000-8000-00000000000b')
  loop
    perform pg_temp.accedi(utente, 'aal1');
    -- Nemmeno la propria riga di `membri`: l'app non ha niente da leggere prima della seconda verifica.
    for nome in select * from pg_temp.tabelle_pubbliche() loop
      perform pg_temp.niente(caso, nome);
    end loop;
    perform pg_temp.nessuna_scrittura(caso);
    perform pg_temp.vietato(caso, $q$update public.membri set ruolo = 'collaboratore'$q$);
    perform pg_temp.vietato(caso, $q$update public.membri set stato = 'revocato'$q$);
    perform pg_temp.vietato(caso, $q$insert into public.proposte (organizzazione_id, tipo, contenuto)
      values ('prova-a', 'uscita', '{"prima": {}, "dopo": {}}')$q$);
    perform pg_temp.vietato(caso, $q$update public.proposte set nota = 'x'$q$);
  end loop;

  -- Gli stessi utenti, con aal2, vedono la loro organizzazione: è l'`aal` a fare la differenza.
  perform pg_temp.accedi('00000000-0000-4000-8000-00000000000c', 'aal2');
  perform pg_temp.attese('8 (Collaboratore aal2)', 'select * from public.club', 1);
  perform pg_temp.attese('8 (Collaboratore aal2)', 'select * from public.membri', 1);
  perform pg_temp.accedi('00000000-0000-4000-8000-00000000000a', 'aal2');
  perform pg_temp.attese('8 (Admin aal2)', 'select * from public.club', 1);
  perform pg_temp.attese('8 (Admin aal2)', 'select * from public.membri', 4);
  perform pg_temp.attese('8 (Admin aal2)', 'select * from public.proposte', 2);
end
$$;
reset role;

-- ---------------------------------------------------------------------------
-- 9. JWT senza la claim `aal` o con un valore strano: vale come non verificato
-- ---------------------------------------------------------------------------

set local role authenticated;
do $$
declare
  nome text;
  caso text := '9 (senza aal)';
  livello text;
  utente text := '00000000-0000-4000-8000-00000000000a';
begin
  perform pg_temp.accedi_senza_aal(utente);
  for nome in select * from pg_temp.tabelle_pubbliche() loop
    perform pg_temp.niente(caso, nome);
  end loop;
  perform pg_temp.nessuna_scrittura(caso);

  foreach livello in array array['AAL2', 'aal 2', '', 'aal3'] loop
    perform pg_temp.accedi(utente, livello);
    for nome in select * from pg_temp.tabelle_pubbliche() loop
      perform pg_temp.niente('9 (aal «' || livello || '»)', nome);
    end loop;
    perform pg_temp.nessuna_scrittura('9 (aal «' || livello || '»)');
  end loop;
end
$$;
reset role;

rollback;

select 'RLS: tutti i test superati' as esito;
