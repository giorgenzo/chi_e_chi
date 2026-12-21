-- 0001: tabelle di v0.3a (ADR 0003 e 0004). Solo dati finti.
-- Ogni tabella nasce chiusa: RLS attiva e nessun privilegio per anon e authenticated.
-- Le regole che aprono la lettura stanno in 0002_rls.sql.

create domain public.stagione as text check (value ~ '^[0-9]{4}-[0-9]{2}$');

-- «Da verificare» non è ammesso nel catalogo: esiste solo in `proposte`.
create domain public.attendibilita_catalogo as text
  check (value in ('alta', 'media', 'fonti-discordanti'));

-- ---------------------------------------------------------------------------
-- Di sistema
-- ---------------------------------------------------------------------------

create table public.organizzazioni (
  id text primary key check (id <> ''),
  nome text not null,
  -- «Oggi» dei dati, per «Aggiornato N giorni fa». Vuota = oggi.
  data_riferimento date,
  creata_il timestamptz not null default now()
);

create table public.membri (
  organizzazione_id text not null references public.organizzazioni (id) on delete cascade,
  utente_id uuid not null references auth.users (id) on delete cascade,
  ruolo text not null check (ruolo in ('admin', 'collaboratore')),
  stato text not null default 'invitato' check (stato in ('invitato', 'attivo', 'revocato')),
  invitato_il timestamptz not null default now(),
  attivato_il timestamptz,
  revocato_il timestamptz,
  primary key (organizzazione_id, utente_id)
);
create index membri_utente on public.membri (utente_id);

-- Si riempie dal blocco 3. `utente_id` senza chiave esterna: la traccia resta anche se l'utente sparisce.
create table public.registro_azioni (
  id bigint generated always as identity primary key,
  organizzazione_id text not null references public.organizzazioni (id),
  utente_id uuid,
  quando timestamptz not null default now(),
  azione text not null,
  dettagli jsonb
);
create index registro_azioni_quando on public.registro_azioni (organizzazione_id, quando);

-- ---------------------------------------------------------------------------
-- Comuni a tutte le organizzazioni (configurazione)
-- ---------------------------------------------------------------------------

create table public.paesi (
  id text primary key,
  nome text not null,
  ordine integer not null
);

create table public.competizioni (
  id text primary key,
  paese_id text not null references public.paesi (id),
  nome text not null,
  livello integer not null,
  squadra_giovanile_principale text not null,
  squadre_giovanili text[],
  zone jsonb not null default '[]' check (jsonb_typeof(zone) = 'array')
);
create index competizioni_paese on public.competizioni (paese_id);

create table public.gironi (
  competizione_id text not null references public.competizioni (id) on delete cascade,
  id text not null,
  nome text not null,
  incluso boolean not null,
  zone jsonb check (zone is null or jsonb_typeof(zone) = 'array'),
  primary key (competizione_id, id)
);

create table public.ruoli (
  id text primary key,
  nome text not null,
  area text not null check (area in ('prima-squadra', 'settore-giovanile')),
  multiplo boolean not null,
  ordine integer not null,
  competizioni text[],
  fuori_standard boolean not null default false,
  in_riga_di text references public.ruoli (id),
  con_qualifica boolean not null default false
);
create index ruoli_in_riga_di on public.ruoli (in_riga_di);

-- ---------------------------------------------------------------------------
-- Di un'organizzazione. Chiave: (organizzazione_id, id testuale della demo).
-- ---------------------------------------------------------------------------

create table public.club (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  nome text not null,
  citta text not null,
  paese_id text not null references public.paesi (id),
  colori text[] check (colori is null or cardinality(colori) = 2),
  sigla text,
  primary key (organizzazione_id, id)
);
create index club_paese on public.club (paese_id);

-- Niente foto, data di nascita né recapiti (ADR 0002 e 0004).
create table public.persone (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  nome text not null,
  cognome text not null,
  nazionalita text,
  profili jsonb not null default '[]' check (jsonb_typeof(profili) = 'array'),
  primary key (organizzazione_id, id)
);

create table public.fonti (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  nome text not null,
  tipo text not null check (tipo in ('sito-ufficiale', 'comunicato', 'articolo', 'conferma-interna')),
  indirizzo text,
  primary key (organizzazione_id, id),
  check (tipo = 'conferma-interna' or indirizzo is not null)
);

create table public.incarichi (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  persona_id text not null,
  club_id text not null,
  ruolo_id text not null references public.ruoli (id),
  dalla public.stagione not null,
  alla public.stagione,
  inizio date,
  fine date,
  qualifica text,
  fonte_id text not null,
  verificato_il date not null,
  attendibilita public.attendibilita_catalogo not null,
  primary key (organizzazione_id, id),
  foreign key (organizzazione_id, persona_id) references public.persone (organizzazione_id, id),
  foreign key (organizzazione_id, club_id) references public.club (organizzazione_id, id),
  foreign key (organizzazione_id, fonte_id) references public.fonti (organizzazione_id, id),
  check (alla is null or alla >= dalla),
  check (inizio is null or fine is null or fine >= inizio)
);
create index incarichi_persona on public.incarichi (organizzazione_id, persona_id);
create index incarichi_club_stagione on public.incarichi (organizzazione_id, club_id, dalla, alla);
create index incarichi_fonte on public.incarichi (organizzazione_id, fonte_id);
create index incarichi_ruolo on public.incarichi (ruolo_id);

create table public.ruoli_vacanti (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  club_id text not null,
  ruolo_id text not null references public.ruoli (id),
  stagione public.stagione not null,
  fonte_id text not null,
  verificato_il date not null,
  nota text,
  dal date,
  primary key (organizzazione_id, id),
  foreign key (organizzazione_id, club_id) references public.club (organizzazione_id, id),
  foreign key (organizzazione_id, fonte_id) references public.fonti (organizzazione_id, id)
);
create index ruoli_vacanti_club_stagione on public.ruoli_vacanti (organizzazione_id, club_id, stagione);
create index ruoli_vacanti_fonte on public.ruoli_vacanti (organizzazione_id, fonte_id);
create index ruoli_vacanti_ruolo on public.ruoli_vacanti (ruolo_id);

create table public.periodi_calciatore (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  persona_id text not null,
  club_id text not null,
  dalla public.stagione not null,
  alla public.stagione not null,
  fonte_id text not null,
  verificato_il date not null,
  attendibilita public.attendibilita_catalogo not null,
  primary key (organizzazione_id, id),
  foreign key (organizzazione_id, persona_id) references public.persone (organizzazione_id, id),
  foreign key (organizzazione_id, club_id) references public.club (organizzazione_id, id),
  foreign key (organizzazione_id, fonte_id) references public.fonti (organizzazione_id, id),
  check (alla >= dalla)
);
create index periodi_calciatore_persona on public.periodi_calciatore (organizzazione_id, persona_id);
create index periodi_calciatore_club_stagione on public.periodi_calciatore (organizzazione_id, club_id, dalla, alla);
create index periodi_calciatore_fonte on public.periodi_calciatore (organizzazione_id, fonte_id);

create table public.partecipazioni (
  organizzazione_id text not null references public.organizzazioni (id),
  club_id text not null,
  competizione_id text not null references public.competizioni (id),
  stagione public.stagione not null,
  girone_id text,
  primary key (organizzazione_id, club_id, stagione),
  foreign key (organizzazione_id, club_id) references public.club (organizzazione_id, id),
  -- Senza girone (competizione a girone unico) questa chiave non si controlla.
  foreign key (competizione_id, girone_id) references public.gironi (competizione_id, id)
);
create index partecipazioni_stagione on public.partecipazioni (organizzazione_id, stagione, competizione_id);
create index partecipazioni_girone on public.partecipazioni (competizione_id, girone_id);

-- Classifiche reali: l'attribuzione e la licenza (CC BY-SA 4.0) viaggiano con i dati.
create table public.classifiche (
  organizzazione_id text not null references public.organizzazioni (id),
  id text not null,
  competizione_id text not null references public.competizioni (id),
  stagione public.stagione not null,
  girone_id text,
  fonte text not null,
  titolo text not null,
  url text not null,
  revid bigint,
  data_versione date not null,
  licenza text not null,
  licenza_url text not null,
  segnaposto boolean not null default false,
  primary key (organizzazione_id, id),
  unique nulls not distinct (organizzazione_id, competizione_id, stagione, girone_id),
  foreign key (competizione_id, girone_id) references public.gironi (competizione_id, id)
);
create index classifiche_girone on public.classifiche (competizione_id, girone_id);

create table public.righe_classifica (
  organizzazione_id text not null references public.organizzazioni (id),
  classifica_id text not null,
  club_id text not null,
  posizione integer not null check (posizione >= 1),
  punti integer not null,
  giocate integer not null check (giocate >= 0),
  primary key (organizzazione_id, classifica_id, club_id),
  foreign key (organizzazione_id, classifica_id)
    references public.classifiche (organizzazione_id, id) on delete cascade,
  foreign key (organizzazione_id, club_id) references public.club (organizzazione_id, id)
);
create index righe_classifica_club on public.righe_classifica (organizzazione_id, club_id);

-- ---------------------------------------------------------------------------
-- Coda «Da approvare»
-- ---------------------------------------------------------------------------

-- La fonte sta dentro la proposta: può essere nuova, e nel catalogo non si scrive finché non è approvata.
create table public.proposte (
  organizzazione_id text not null references public.organizzazioni (id),
  id uuid not null default gen_random_uuid(),
  -- Per aggiungere un tipo basta una migrazione: `drop constraint proposte_tipo_ammesso` e `add constraint`
  -- con l'elenco nuovo.
  tipo text not null
    constraint proposte_tipo_ammesso check (tipo in ('nuovo-incarico', 'uscita', 'ruolo-vacante', 'cambio-ruolo')),
  stato text not null default 'in-attesa' check (stato in ('in-attesa', 'approvata', 'scartata')),
  contenuto jsonb not null check (jsonb_typeof(contenuto) = 'object' and contenuto ?& array['prima', 'dopo']),
  fonte jsonb check (
    fonte is null or (
      jsonb_typeof(fonte) = 'object'
      and coalesce(fonte ->> 'tipo' in ('sito-ufficiale', 'comunicato', 'articolo', 'conferma-interna'), false)
    )
  ),
  attendibilita text check (attendibilita in ('alta', 'media', 'fonti-discordanti', 'da-verificare')),
  creata_da uuid not null default auth.uid(),
  creata_il timestamptz not null default now(),
  decisa_da uuid,
  decisa_il timestamptz,
  nota text,
  primary key (organizzazione_id, id),
  check ((stato = 'in-attesa') = (decisa_il is null))
);
create index proposte_coda on public.proposte (organizzazione_id, stato, creata_il);

-- ---------------------------------------------------------------------------
-- Chiusura: RLS su ogni tabella e nessun privilegio ereditato dai default di Supabase
-- ---------------------------------------------------------------------------

alter table public.organizzazioni enable row level security;
alter table public.membri enable row level security;
alter table public.registro_azioni enable row level security;
alter table public.paesi enable row level security;
alter table public.competizioni enable row level security;
alter table public.gironi enable row level security;
alter table public.ruoli enable row level security;
alter table public.club enable row level security;
alter table public.persone enable row level security;
alter table public.fonti enable row level security;
alter table public.incarichi enable row level security;
alter table public.ruoli_vacanti enable row level security;
alter table public.periodi_calciatore enable row level security;
alter table public.partecipazioni enable row level security;
alter table public.classifiche enable row level security;
alter table public.righe_classifica enable row level security;
alter table public.proposte enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
