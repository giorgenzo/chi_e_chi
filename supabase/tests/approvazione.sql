-- Test della funzione `approva_proposta` (0004_approvazione.sql, ridefinita in 0005_ruoli_e_campi.sql). Si esegue dal connettore come `postgres`,
-- tutto insieme, dopo le migrazioni 0001-0005. Crea dati di prova, finisce con rollback e non lascia niente.
-- Se qualcosa non torna si ferma con un errore «APPROVAZIONE …»; se va tutto bene l'ultima riga lo dice.
-- Funziona con o senza la semina (usa solo dati propri, in due organizzazioni di prova).

begin;

-- ---------------------------------------------------------------------------
-- Dati di prova
-- ---------------------------------------------------------------------------

insert into auth.users (id) values
  ('00000000-0000-4000-8000-00000000000a'),  -- Admin di A
  ('00000000-0000-4000-8000-00000000000c'),  -- Collaboratore di A
  ('00000000-0000-4000-8000-00000000000b'),  -- Admin di B
  ('00000000-0000-4000-8000-00000000000f');  -- non membro

insert into public.organizzazioni (id, nome) values ('prova-a', 'Prova A'), ('prova-b', 'Prova B');
insert into public.membri (organizzazione_id, utente_id, ruolo, stato) values
  ('prova-a', '00000000-0000-4000-8000-00000000000a', 'admin', 'attivo'),
  ('prova-a', '00000000-0000-4000-8000-00000000000c', 'collaboratore', 'attivo'),
  ('prova-b', '00000000-0000-4000-8000-00000000000b', 'admin', 'attivo');

insert into public.paesi (id, nome, ordine) values ('prova-paese', 'Paese di prova', 99);
insert into public.ruoli (id, nome, area, multiplo, ordine, con_qualifica) values
  ('prova-singolo', 'Ruolo singolo', 'prima-squadra', false, 90, false),
  ('prova-altro', 'Altro ruolo singolo', 'prima-squadra', false, 91, false),
  ('prova-quarto', 'Quarto ruolo singolo', 'prima-squadra', false, 92, false),
  ('prova-multiplo', 'Ruolo multiplo', 'settore-giovanile', true, 93, true);

insert into public.club (organizzazione_id, id, nome, citta, paese_id) values
  ('prova-a', 'c1', 'Club uno', 'Città', 'prova-paese'),
  ('prova-a', 'c2', 'Club due', 'Città', 'prova-paese'),
  ('prova-a', 'c3', 'Club tre', 'Città', 'prova-paese'),
  ('prova-b', 'c1', 'Club uno di B', 'Città', 'prova-paese');
insert into public.persone (organizzazione_id, id, nome, cognome) values
  ('prova-a', 'p1', 'Aldo', 'Alfa'), ('prova-a', 'p2', 'Bruno', 'Beta'),
  ('prova-a', 'p3', 'Carlo', 'Gamma'), ('prova-a', 'p4', 'Dario', 'Delta'),
  ('prova-b', 'p1', 'Enzo', 'Epsilon');
insert into public.fonti (organizzazione_id, id, nome, tipo) values
  ('prova-a', 'f1', 'Conferma di prova', 'conferma-interna'),
  ('prova-b', 'f1', 'Conferma di prova', 'conferma-interna');

insert into public.incarichi
  (organizzazione_id, id, persona_id, club_id, ruolo_id, dalla, alla, inizio, fine, fonte_id, verificato_il, attendibilita)
values
  -- i1: titolare del ruolo singolo in c1 (uscirà)
  ('prova-a', 'i1', 'p1', 'c1', 'prova-singolo', '2025-26', null, date '2025-08-01', null, 'f1', date '2026-12-01', 'media'),
  -- i2: cambio di ruolo con data esatta
  ('prova-a', 'i2', 'p2', 'c1', 'prova-altro', '2026-27', null, date '2026-08-01', null, 'f1', date '2026-12-01', 'alta'),
  -- i3: cambio di ruolo senza data
  ('prova-a', 'i3', 'p3', 'c2', 'prova-singolo', '2024-25', null, null, null, 'f1', date '2026-12-01', 'alta'),
  -- i4: chi lascia il ruolo che diventa vacante
  ('prova-a', 'i4', 'p4', 'c2', 'prova-quarto', '2026-27', null, null, null, 'f1', date '2026-12-01', 'alta'),
  -- i5: ruolo occupato in c3
  ('prova-a', 'i5', 'p2', 'c3', 'prova-singolo', '2026-27', null, null, null, 'f1', date '2026-12-01', 'alta'),
  -- i6: ruolo concluso da tempo in c3 (non occupa il ruolo)
  ('prova-a', 'i6', 'p4', 'c3', 'prova-altro', '2023-24', '2024-25', null, null, 'f1', date '2026-12-01', 'alta'),
  -- i7: cambio di ruolo con i campi nuovi; i8: uscita con la data di verifica della fonte
  ('prova-a', 'i7', 'p1', 'c3', 'prova-multiplo', '2026-27', null, null, null, 'f1', date '2026-12-01', 'alta'),
  ('prova-a', 'i8', 'p3', 'c3', 'prova-multiplo', '2026-27', null, null, null, 'f1', date '2026-12-01', 'alta');
insert into public.ruoli_vacanti (organizzazione_id, id, club_id, ruolo_id, stagione, fonte_id, verificato_il)
values ('prova-a', 'v1', 'c1', 'prova-singolo', '2026-27', 'f1', date '2026-12-01');

-- Proposte: l'id dice il caso (…0101 = caso 1).
insert into public.proposte (organizzazione_id, id, tipo, contenuto, fonte, attendibilita, creata_da) values
  ('prova-a', '00000000-0000-4000-8000-000000000101', 'uscita',
    '{"prima": {"incaricoId": "i1"}, "dopo": {"fine": "2026-09-30"}}',
    '{"tipo": "comunicato", "nome": "Comunicato di prova", "url": "https://esempio.test/uscita"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000102', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"nome": "Fabio", "cognome": "Zeta", "nazionalita": "Italia"},
      "clubId": "c1", "ruoloId": "prova-singolo", "dalla": "2026-27", "inizio": "2026-10-01"}}',
    '{"tipo": "sito-ufficiale", "nome": "Sito di prova", "url": "https://esempio.test/nuovo"}',
    'media', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000103', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"id": "p2"}, "clubId": "c1", "ruoloId": "prova-multiplo",
      "dalla": "2026-27", "qualifica": "U17"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'fonti-discordanti', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000104', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"id": "p3"}, "clubId": "c1", "ruoloId": "prova-multiplo", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000105', 'ruolo-vacante',
    '{"prima": {"incaricoId": "i4"}, "dopo": {"clubId": "c2", "ruoloId": "prova-quarto", "stagione": "2026-27",
      "dal": "2026-11-10", "nota": "Dimissioni"}}',
    '{"tipo": "comunicato", "nome": "Comunicato di prova", "url": "https://esempio.test/uscita"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000106', 'cambio-ruolo',
    '{"prima": {"incaricoId": "i2"}, "dopo": {"ruoloId": "prova-quarto", "dalla": "2026-27", "inizio": "2026-10-15"}}',
    '{"tipo": "articolo", "nome": "Articolo di prova", "url": "https://esempio.test/cambio"}',
    'media', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000107', 'cambio-ruolo',
    '{"prima": {"incaricoId": "i3"}, "dopo": {"ruoloId": "prova-altro", "dalla": "2026-27"}}',
    '{"tipo": "articolo", "nome": "Articolo di prova", "url": "https://esempio.test/cambio"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  -- Da rifiutare
  ('prova-a', '00000000-0000-4000-8000-000000000201', 'nuovo-incarico',   -- ruolo occupato (i5), con persona e fonte nuove
    '{"prima": null, "dopo": {"persona": {"nome": "Gino", "cognome": "Eta"}, "clubId": "c3", "ruoloId": "prova-singolo",
      "dalla": "2026-27"}}',
    '{"tipo": "sito-ufficiale", "nome": "Sito mai visto", "url": "https://esempio.test/mai-visto"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000202', 'uscita',            -- «Da verificare»
    '{"prima": {"incaricoId": "i5"}, "dopo": {"fine": "2026-11-01"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'da-verificare', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000203', 'uscita',            -- senza attendibilità
    '{"prima": {"incaricoId": "i5"}, "dopo": {"fine": "2026-11-01"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    null, '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000204', 'ruolo-vacante',     -- il ruolo ha ancora un titolare (i5)
    '{"prima": {}, "dopo": {"clubId": "c3", "ruoloId": "prova-singolo", "stagione": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000205', 'uscita',            -- la fine non cade nell'ultima stagione
    '{"prima": {"incaricoId": "i5"}, "dopo": {"fine": "2026-11-01", "alla": "2025-26"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000206', 'nuovo-incarico',   -- data di inizio fuori dalla stagione
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c3", "ruoloId": "prova-multiplo",
      "dalla": "2026-27", "inizio": "2025-09-01"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000207', 'nuovo-incarico',   -- squadra seguita in un ruolo che non la prevede
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c3", "ruoloId": "prova-altro",
      "dalla": "2026-27", "qualifica": "U17"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000208', 'nuovo-incarico',   -- persona nuova senza cognome
    '{"prima": null, "dopo": {"persona": {"nome": "Solo"}, "clubId": "c3", "ruoloId": "prova-altro", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000209', 'uscita',            -- fonte senza indirizzo (non è una conferma interna)
    '{"prima": {"incaricoId": "i5"}, "dopo": {"fine": "2026-11-01"}}',
    '{"tipo": "articolo", "nome": "Articolo senza indirizzo"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-00000000020a', 'uscita',            -- incarico già concluso (i6)
    '{"prima": {"incaricoId": "i6"}, "dopo": {"fine": "2026-11-01"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-00000000020b', 'nuovo-incarico',   -- club inesistente
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "nessuno", "ruoloId": "prova-altro", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-00000000020c', 'cambio-ruolo',     -- al ruolo occupato di c3 (i5)
    '{"prima": {"incaricoId": "i2"}, "dopo": {"ruoloId": "prova-singolo", "dalla": "2026-27", "inizio": "2026-10-15"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  -- Con i campi nuovi e la data di verifica della fonte (0005)
  ('prova-a', '00000000-0000-4000-8000-000000000108', 'nuovo-incarico',
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27",
      "dicitura": "  Head of Recruitment ", "area": ["Italia", " Spagna ", "Italia", " "], "responsabile": " Aldo Alfa "}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "2026-11-28"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000109', 'cambio-ruolo',
    '{"prima": {"incaricoId": "i7"}, "dopo": {"ruoloId": "prova-quarto", "dalla": "2026-27", "inizio": "2026-10-20",
      "dicitura": "Technical Director", "area": ["Europa"], "responsabile": "Bruno Beta"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "2026-11-29"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-00000000010a', 'uscita',
    '{"prima": {"incaricoId": "i8"}, "dopo": {"fine": "2026-11-01"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "2026-11-30"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-00000000010b', 'ruolo-vacante',
    '{"prima": {}, "dopo": {"clubId": "c2", "ruoloId": "prova-singolo", "stagione": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "2026-12-02"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-00000000010c', 'nuovo-incarico',   -- campi vuoti
    '{"prima": null, "dopo": {"persona": {"id": "p4"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27", "dicitura": "  ", "area": [""], "responsabile": ""}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": ""}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  -- Da rifiutare per i campi nuovi
  ('prova-a', '00000000-0000-4000-8000-000000000210', 'nuovo-incarico',   -- verifica nel futuro
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "2999-01-01"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000211', 'nuovo-incarico',   -- giorno che non esiste
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "2026-02-30"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000212', 'nuovo-incarico',   -- formato sbagliato
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team", "verificatoIl": "01/12/2026"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000213', 'nuovo-incarico',   -- area non in elenco
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27", "area": "Italia"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  ('prova-a', '00000000-0000-4000-8000-000000000214', 'nuovo-incarico',   -- area con un numero
    '{"prima": null, "dopo": {"persona": {"id": "p1"}, "clubId": "c2", "ruoloId": "prova-multiplo", "dalla": "2026-27", "area": ["Italia", 3]}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000a'),
  -- Di B
  ('prova-b', '00000000-0000-4000-8000-0000000003b1', 'uscita',
    '{"prima": {"incaricoId": "i1"}, "dopo": {"fine": "2026-11-01"}}',
    '{"tipo": "conferma-interna", "nome": "Conferma interna del team"}',
    'alta', '00000000-0000-4000-8000-00000000000b');

-- ---------------------------------------------------------------------------
-- Attrezzi del test (spariscono con la sessione)
-- ---------------------------------------------------------------------------

create function pg_temp.accedi(utente text, livello text default 'aal2') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', utente, 'role', 'authenticated', 'aal', livello)::text, true);
end
$$;

-- Approva con l'accesso di `utente` (come farebbe l'app); torna `postgres` alla fine.
create function pg_temp.approva(utente text, livello text, org text, id text, nota text default null)
returns void language plpgsql as $$
begin
  perform pg_temp.accedi(utente, livello);
  execute 'set local role authenticated';
  perform public.approva_proposta(org, id::uuid, nota);
  execute 'reset role';
end
$$;

create function pg_temp.approva_admin(id text, nota text default null) returns void language plpgsql as $$
begin
  perform pg_temp.approva('00000000-0000-4000-8000-00000000000a', 'aal2', 'prova-a', id, nota);
end
$$;

-- Il rifiuto deve avere il codice atteso (o, con `permesso`, il «permesso negato» del database senza codice).
create function pg_temp.rifiutata(caso text, utente text, livello text, org text, id text, atteso text)
returns void language plpgsql as $$
declare
  stato text;
  dettaglio text;
begin
  begin
    perform pg_temp.approva(utente, livello, org, id);
  exception when others then
    get stacked diagnostics stato = returned_sqlstate, dettaglio = pg_exception_detail;
    if atteso = 'permesso' then
      if stato = '42501' and dettaglio is null then return; end if;
      raise exception 'APPROVAZIONE %: attesi «permesso negato» senza codice, dato % (%)', caso, stato, dettaglio;
    end if;
    if dettaglio is distinct from 'codice:' || atteso then
      raise exception 'APPROVAZIONE %: atteso codice «%», dato % (stato %)', caso, atteso, dettaglio, stato;
    end if;
    return;
  end;
  raise exception 'APPROVAZIONE %: doveva essere rifiutata (%) e non lo è stata', caso, atteso;
end
$$;

create function pg_temp.rifiutata_admin(caso text, id text, atteso text) returns void language plpgsql as $$
begin
  perform pg_temp.rifiutata(caso, '00000000-0000-4000-8000-00000000000a', 'aal2', 'prova-a', id, atteso);
end
$$;

create function pg_temp.attese(caso text, interrogazione text, n bigint) returns void language plpgsql as $$
declare trovate bigint;
begin
  execute 'select count(*) from (' || interrogazione || ') q' into trovate;
  if trovate <> n then
    raise exception 'APPROVAZIONE %: «%» dà % righe, attese %', caso, interrogazione, trovate, n;
  end if;
end
$$;

-- Fotografia di ciò che l'approvazione può scrivere, per provare che un rifiuto non lascia niente.
create function pg_temp.fotografia() returns text language sql as $$
  select concat_ws('|',
    (select count(*) from public.persone), (select count(*) from public.fonti),
    (select count(*) from public.incarichi), (select count(*) from public.ruoli_vacanti),
    (select count(*) from public.registro_azioni),
    (select coalesce(string_agg(i.id || ':' || coalesce(i.fine::text, '') || ':' || coalesce(i.alla, '') || ':' || i.fonte_id, ',' order by i.id), '')
       from public.incarichi i),
    (select count(*) from public.proposte where stato <> 'in-attesa'))
$$;

-- ---------------------------------------------------------------------------
-- Struttura: chi può chiamarla
-- ---------------------------------------------------------------------------

do $$
begin
  if has_function_privilege('anon', 'public.approva_proposta(text, uuid, text)', 'execute') then
    raise exception 'APPROVAZIONE struttura: anon può eseguire approva_proposta';
  end if;
  if not has_function_privilege('authenticated', 'public.approva_proposta(text, uuid, text)', 'execute') then
    raise exception 'APPROVAZIONE struttura: authenticated non può eseguire approva_proposta';
  end if;
  if has_function_privilege('service_role', 'public.approva_proposta(text, uuid, text)', 'execute') then
    raise exception 'APPROVAZIONE struttura: service_role può eseguire approva_proposta';
  end if;
  if (select not p.prosecdef or p.proconfig is null or not ('search_path=""' = any (p.proconfig))
      from pg_catalog.pg_proc p where p.oid = 'public.approva_proposta(text, uuid, text)'::regprocedure) then
    raise exception 'APPROVAZIONE struttura: approva_proposta deve essere security definer con search_path vuoto';
  end if;
  if exists (
    select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privato' and p.proname in ('rifiuta', 'stagione_valida', 'stagione_della_data',
      'stagione_precedente', 'leggi_data', 'ruolo_occupato', 'chiudi_incarico')
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
  ) then
    raise exception 'APPROVAZIONE struttura: una funzione di appoggio è eseguibile da anon o authenticated';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Chi non può approvare: nessuna scrittura
-- ---------------------------------------------------------------------------

do $$
declare prima text := pg_temp.fotografia();
begin
  perform pg_temp.rifiutata('Collaboratore', '00000000-0000-4000-8000-00000000000c', 'aal2', 'prova-a',
    '00000000-0000-4000-8000-000000000102', 'non-autorizzato');
  perform pg_temp.rifiutata('non membro', '00000000-0000-4000-8000-00000000000f', 'aal2', 'prova-a',
    '00000000-0000-4000-8000-000000000102', 'non-autorizzato');
  perform pg_temp.rifiutata('Admin di B su A', '00000000-0000-4000-8000-00000000000b', 'aal2', 'prova-a',
    '00000000-0000-4000-8000-000000000102', 'non-autorizzato');
  perform pg_temp.rifiutata('Admin di A con aal1', '00000000-0000-4000-8000-00000000000a', 'aal1', 'prova-a',
    '00000000-0000-4000-8000-000000000102', 'non-autorizzato');
  perform pg_temp.rifiutata('Admin di A senza aal', '00000000-0000-4000-8000-00000000000a', null, 'prova-a',
    '00000000-0000-4000-8000-000000000102', 'non-autorizzato');
  -- Admin di B con il suo ordine ma l'id di una proposta di A: per lui non esiste.
  perform pg_temp.rifiutata('Admin di B, id di A', '00000000-0000-4000-8000-00000000000b', 'aal2', 'prova-b',
    '00000000-0000-4000-8000-000000000102', 'proposta-non-trovata');
  if pg_temp.fotografia() <> prima then raise exception 'APPROVAZIONE: un rifiuto ha scritto qualcosa'; end if;
end
$$;

-- anon: la funzione non la può nemmeno chiamare.
do $$
begin
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  execute 'set local role anon';
  begin
    perform public.approva_proposta('prova-a', '00000000-0000-4000-8000-000000000102', null);
    execute 'reset role';
    raise exception 'APPROVAZIONE anon: la funzione è stata eseguita';
  exception when insufficient_privilege then
    execute 'reset role';
  end;
end
$$;

-- ---------------------------------------------------------------------------
-- Rifiuti per il contenuto: nessuna scrittura parziale (la 201 crea prima fonte e persona, poi trova il ruolo occupato)
-- ---------------------------------------------------------------------------

do $$
declare prima text := pg_temp.fotografia();
begin
  perform pg_temp.rifiutata_admin('ruolo occupato', '00000000-0000-4000-8000-000000000201', 'ruolo-occupato');
  perform pg_temp.rifiutata_admin('Da verificare', '00000000-0000-4000-8000-000000000202', 'da-verificare');
  perform pg_temp.rifiutata_admin('senza attendibilità', '00000000-0000-4000-8000-000000000203', 'da-verificare');
  perform pg_temp.rifiutata_admin('vacante con titolare', '00000000-0000-4000-8000-000000000204', 'ruolo-con-titolare');
  perform pg_temp.rifiutata_admin('fine fuori stagione', '00000000-0000-4000-8000-000000000205', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('inizio fuori stagione', '00000000-0000-4000-8000-000000000206', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('qualifica non prevista', '00000000-0000-4000-8000-000000000207', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('persona senza cognome', '00000000-0000-4000-8000-000000000208', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('fonte senza indirizzo', '00000000-0000-4000-8000-000000000209', 'fonte-senza-indirizzo');
  perform pg_temp.rifiutata_admin('incarico già concluso', '00000000-0000-4000-8000-00000000020a', 'incarico-gia-concluso');
  perform pg_temp.rifiutata_admin('club inesistente', '00000000-0000-4000-8000-00000000020b', 'club-non-trovato');
  perform pg_temp.rifiutata_admin('cambio verso ruolo occupato', '00000000-0000-4000-8000-00000000020c', 'ruolo-occupato');
  perform pg_temp.rifiutata_admin('verifica nel futuro', '00000000-0000-4000-8000-000000000210', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('verifica in un giorno che non esiste', '00000000-0000-4000-8000-000000000211', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('verifica in un altro formato', '00000000-0000-4000-8000-000000000212', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('area non in elenco', '00000000-0000-4000-8000-000000000213', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('area con un numero', '00000000-0000-4000-8000-000000000214', 'contenuto-non-valido');
  perform pg_temp.rifiutata_admin('proposta inesistente', '00000000-0000-4000-8000-0000000009ff', 'proposta-non-trovata');
  if pg_temp.fotografia() <> prima then raise exception 'APPROVAZIONE: un rifiuto ha lasciato scritture parziali'; end if;
  perform pg_temp.attese('rifiuti', $q$select 1 from public.proposte where organizzazione_id = 'prova-a' and stato <> 'in-attesa'$q$, 0);
end
$$;

-- ---------------------------------------------------------------------------
-- 1. Uscita: l'incarico si chiude con fine e stagione finale, con la fonte nuova
-- ---------------------------------------------------------------------------

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000101', 'Visto il comunicato');
select pg_temp.attese('1 uscita',
  $q$select 1 from public.incarichi i join public.fonti f on f.organizzazione_id = i.organizzazione_id and f.id = i.fonte_id
     where i.organizzazione_id = 'prova-a' and i.id = 'i1' and i.fine = date '2026-09-30' and i.alla = '2026-27'
       and i.verificato_il = current_date and i.attendibilita = 'alta'
       and f.nome = 'Comunicato di prova' and f.tipo = 'comunicato' and f.indirizzo = 'https://esempio.test/uscita'$q$, 1);
select pg_temp.attese('1 proposta decisa',
  $q$select 1 from public.proposte where organizzazione_id = 'prova-a' and id = '00000000-0000-4000-8000-000000000101'
     and stato = 'approvata' and decisa_il is not null and decisa_da = '00000000-0000-4000-8000-00000000000a'
       and nota = 'Visto il comunicato'$q$, 1);
select pg_temp.attese('1 registro',
  $q$select 1 from public.registro_azioni where organizzazione_id = 'prova-a' and azione = 'proposta-approvata'
     and utente_id = '00000000-0000-4000-8000-00000000000a'
     and dettagli = '{"propostaId": "00000000-0000-4000-8000-000000000101", "tipo": "uscita"}'::jsonb$q$, 1);

-- Doppia approvazione: rifiutata, e non scrive un'altra riga di registro.
do $$
declare prima text := pg_temp.fotografia();
begin
  perform pg_temp.rifiutata_admin('doppia approvazione', '00000000-0000-4000-8000-000000000101', 'non-in-attesa');
  if pg_temp.fotografia() <> prima then raise exception 'APPROVAZIONE: la doppia approvazione ha scritto'; end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Nuovo incarico con persona e fonte nuove: toglie il Ruolo vacante dello stesso club, ruolo e stagione
-- ---------------------------------------------------------------------------

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000102');
select pg_temp.attese('2 persona nuova',
  $q$select 1 from public.persone where organizzazione_id = 'prova-a' and nome = 'Fabio' and cognome = 'Zeta'
     and nazionalita = 'Italia'$q$, 1);
select pg_temp.attese('2 incarico',
  $q$select 1 from public.incarichi i
     join public.persone p on p.organizzazione_id = i.organizzazione_id and p.id = i.persona_id
     join public.fonti f on f.organizzazione_id = i.organizzazione_id and f.id = i.fonte_id
     where i.organizzazione_id = 'prova-a' and p.cognome = 'Zeta' and i.club_id = 'c1' and i.ruolo_id = 'prova-singolo'
       and i.dalla = '2026-27' and i.alla is null and i.inizio = date '2026-10-01' and i.fine is null
       and i.verificato_il = current_date and i.attendibilita = 'media' and f.nome = 'Sito di prova'$q$, 1);
select pg_temp.attese('2 vacante tolto',
  $q$select 1 from public.ruoli_vacanti where organizzazione_id = 'prova-a' and id = 'v1'$q$, 0);

-- ---------------------------------------------------------------------------
-- 3. Ruolo multiplo: più titolari, con la squadra seguita; la Conferma interna è una fonte senza indirizzo
-- ---------------------------------------------------------------------------

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000103');
select pg_temp.approva_admin('00000000-0000-4000-8000-000000000104');
select pg_temp.attese('3 due titolari',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and club_id = 'c1' and ruolo_id = 'prova-multiplo'
     and fine is null$q$, 2);
select pg_temp.attese('3 qualifica e fonte',
  $q$select 1 from public.incarichi i join public.fonti f on f.organizzazione_id = i.organizzazione_id and f.id = i.fonte_id
     where i.organizzazione_id = 'prova-a' and i.persona_id = 'p2' and i.ruolo_id = 'prova-multiplo'
       and i.qualifica = 'U17' and i.attendibilita = 'fonti-discordanti'
       and f.tipo = 'conferma-interna' and f.indirizzo is null$q$, 1);
-- La stessa fonte non si duplica.
select pg_temp.attese('3 fonte riusata',
  $q$select 1 from public.fonti where organizzazione_id = 'prova-a' and nome = 'Conferma interna del team'$q$, 1);
select pg_temp.attese('3 fonte del comunicato riusata',
  $q$select 1 from public.fonti where organizzazione_id = 'prova-a' and nome = 'Comunicato di prova'$q$, 1);

-- ---------------------------------------------------------------------------
-- 4. Ruolo vacante: chiude l'incarico di chi lascia (se è ancora aperto) e scrive il Vacante
-- ---------------------------------------------------------------------------

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000105');
select pg_temp.attese('4 chi lascia',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and id = 'i4'
     and fine = date '2026-11-10' and alla = '2026-27'$q$, 1);
select pg_temp.attese('4 vacante',
  $q$select 1 from public.ruoli_vacanti rv join public.fonti f on f.organizzazione_id = rv.organizzazione_id and f.id = rv.fonte_id
     where rv.organizzazione_id = 'prova-a' and rv.club_id = 'c2' and rv.ruolo_id = 'prova-quarto' and rv.stagione = '2026-27'
       and rv.dal = date '2026-11-10' and rv.nota = 'Dimissioni' and rv.verificato_il = current_date
       and f.nome = 'Comunicato di prova'$q$, 1);

-- ---------------------------------------------------------------------------
-- 5. Cambio di ruolo: con la data esatta chiude e riapre quel giorno; senza, solo per stagioni (nessuna data inventata)
-- ---------------------------------------------------------------------------

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000106');
select pg_temp.attese('5 vecchio con data',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and id = 'i2'
     and fine = date '2026-10-15' and alla = '2026-27'$q$, 1);
select pg_temp.attese('5 nuovo con data',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and persona_id = 'p2' and club_id = 'c1'
     and ruolo_id = 'prova-quarto' and dalla = '2026-27' and alla is null and inizio = date '2026-10-15' and fine is null
     and attendibilita = 'media' and verificato_il = current_date$q$, 1);

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000107');
select pg_temp.attese('5 vecchio senza data',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and id = 'i3' and fine is null and alla = '2025-26'$q$, 1);
select pg_temp.attese('5 nuovo senza data',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and persona_id = 'p3' and club_id = 'c2'
     and ruolo_id = 'prova-altro' and dalla = '2026-27' and alla is null and inizio is null and fine is null$q$, 1);

-- ---------------------------------------------------------------------------
-- 6. Data di verifica della fonte e campi nuovi (0005)
-- ---------------------------------------------------------------------------

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000108');
select pg_temp.attese('6 nuovo incarico con i campi nuovi',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and persona_id = 'p1' and club_id = 'c2'
     and ruolo_id = 'prova-multiplo' and dicitura = 'Head of Recruitment' and area_competenza = array['Italia', 'Spagna']
     and responsabile = 'Aldo Alfa' and verificato_il = date '2026-11-28'$q$, 1);

select pg_temp.approva_admin('00000000-0000-4000-8000-000000000109');
select pg_temp.attese('6 cambio di ruolo: il nuovo',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and persona_id = 'p1' and club_id = 'c3'
     and ruolo_id = 'prova-quarto' and dicitura = 'Technical Director' and area_competenza = array['Europa']
     and responsabile = 'Bruno Beta' and verificato_il = date '2026-11-29'$q$, 1);
select pg_temp.attese('6 cambio di ruolo: il vecchio',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and id = 'i7' and fine = date '2026-10-20'
     and verificato_il = date '2026-11-29' and dicitura is null$q$, 1);

select pg_temp.approva_admin('00000000-0000-4000-8000-00000000010a');
select pg_temp.attese('6 uscita',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and id = 'i8' and fine = date '2026-11-01'
     and verificato_il = date '2026-11-30'$q$, 1);

select pg_temp.approva_admin('00000000-0000-4000-8000-00000000010b');
select pg_temp.attese('6 vacante',
  $q$select 1 from public.ruoli_vacanti where organizzazione_id = 'prova-a' and club_id = 'c2' and ruolo_id = 'prova-singolo'
     and stagione = '2026-27' and verificato_il = date '2026-12-02'$q$, 1);

select pg_temp.approva_admin('00000000-0000-4000-8000-00000000010c');
select pg_temp.attese('6 campi vuoti: niente stringhe vuote, data di oggi',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-a' and persona_id = 'p4' and club_id = 'c2'
     and ruolo_id = 'prova-multiplo' and dicitura is null and area_competenza is null and responsabile is null
     and verificato_il = current_date$q$, 1);

-- Le colonne non accettano stringhe vuote nemmeno scrivendo a mano.
do $$
declare
  modifica text;
begin
  foreach modifica in array array[
    $q$update public.incarichi set dicitura = ' ' where organizzazione_id = 'prova-a' and id = 'i1'$q$,
    $q$update public.incarichi set responsabile = '' where organizzazione_id = 'prova-a' and id = 'i1'$q$,
    $q$update public.incarichi set area_competenza = '{}' where organizzazione_id = 'prova-a' and id = 'i1'$q$,
    $q$update public.incarichi set area_competenza = array[''] where organizzazione_id = 'prova-a' and id = 'i1'$q$,
    $q$update public.incarichi set area_competenza = array[null]::text[] where organizzazione_id = 'prova-a' and id = 'i1'$q$,
    $q$update public.ruoli set area_predefinita = '' where id = 'prova-singolo'$q$
  ] loop
    begin
      execute modifica;
      raise exception 'APPROVAZIONE struttura: accettato un valore vuoto (%)', modifica;
    exception when check_violation then null;
    end;
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Registro, isolamento e conteggio finale
-- ---------------------------------------------------------------------------

select pg_temp.attese('registro: una riga per approvazione',
  $q$select 1 from public.registro_azioni where azione = 'proposta-approvata' and organizzazione_id = 'prova-a'$q$, 12);
select pg_temp.attese('B intatta',
  $q$select 1 from public.incarichi where organizzazione_id = 'prova-b'$q$, 0);
select pg_temp.attese('proposta di B intatta',
  $q$select 1 from public.proposte where organizzazione_id = 'prova-b' and stato = 'in-attesa'$q$, 1);
select pg_temp.attese('proposte rifiutate ancora in attesa',
  $q$select 1 from public.proposte where organizzazione_id = 'prova-a' and stato = 'in-attesa'$q$, 17);

rollback;

select 'APPROVAZIONE: tutti i test superati' as esito;
