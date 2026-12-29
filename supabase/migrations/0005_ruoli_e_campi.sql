-- 0005: campi per Italia ed estero (decisioni n. 93 e 94).
--   incarichi: qualifica ufficiale (`dicitura`), aree di competenza e responsabile diretto, tutti facoltativi.
--   ruoli: `area_predefinita`, che l'app usa quando l'incarico non dice l'area («Scout area Italia» → Italia).
--   approva_proposta: la data di verifica è quella della fonte, e `dopo` può portare i tre campi nuovi
--   (`dicitura`, `area` come elenco, `responsabile`) per «nuovo-incarico» e «cambio-ruolo».
-- La data sta in `proposte.fonte ->> 'verificatoIl'` («AAAA-MM-GG»), così vale per tutti i tipi.
-- Le proposte già in coda, senza i campi nuovi, si approvano come prima. Stessa firma: permessi invariati.
-- Va applicata PRIMA di pubblicare il sito che scrive questi campi: la funzione di prima li ignora.

alter table public.incarichi
  add column dicitura text check (btrim(dicitura) <> ''),
  add column area_competenza text[] check (
    cardinality(area_competenza) > 0
    and array_position(area_competenza, null) is null
    and array_position(area_competenza, '') is null
  ),
  add column responsabile text check (btrim(responsabile) <> '');

alter table public.ruoli
  add column area_predefinita text check (btrim(area_predefinita) <> '');

-- ---------------------------------------------------------------------------
-- La funzione di approvazione (come in 0004, con la data di verifica e i campi nuovi)
-- ---------------------------------------------------------------------------

create or replace function public.approva_proposta(p_organizzazione text, p_id uuid, p_nota text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_oggi constant date := current_date;
  -- Il giorno in Italia può essere già «domani» rispetto al server (UTC): una data di oggi non è nel futuro.
  v_oggi_italia constant date := (now() at time zone 'Europe/Rome')::date;
  v_p public.proposte%rowtype;
  v_prima jsonb;
  v_dopo jsonb;
  v_fonte_tipo text;
  v_fonte_nome text;
  v_fonte_indirizzo text;
  v_fonte text;
  v_ruolo public.ruoli%rowtype;
  v_vecchio public.incarichi%rowtype;
  v_persona jsonb;
  v_persona_id text;
  v_club text;
  v_dalla text;
  v_alla text;
  v_stagione text;
  v_inizio date;
  v_fine date;
  v_dal date;
  v_qualifica text;
  v_verificato date;
  v_dicitura text;
  v_area text[];
  v_responsabile text;
begin
  -- 1. Solo un Admin attivo di questa organizzazione, con la 2FA fatta (aal2): lo dicono le stesse funzioni
  --    di cui si servono le regole RLS (0003).
  if not exists (
    select 1 from privato.organizzazioni_da_admin() as o(id) where o.id = p_organizzazione
  ) then
    perform privato.rifiuta('non-autorizzato', 'Solo un Admin può approvare le proposte.', '42501');
  end if;

  -- 2. La proposta è bloccata finché dura la transazione: una seconda approvazione aspetta e poi la trova decisa.
  select * into v_p from public.proposte p
  where p.organizzazione_id = p_organizzazione and p.id = p_id for update;
  if not found then
    perform privato.rifiuta('proposta-non-trovata', 'La proposta non esiste.');
  end if;
  if v_p.stato <> 'in-attesa' then
    perform privato.rifiuta('non-in-attesa', 'La proposta è già stata decisa.');
  end if;

  -- 3. Nel catalogo entrano solo alta, media e fonti discordanti.
  if v_p.attendibilita is null or v_p.attendibilita = 'da-verificare' then
    perform privato.rifiuta('da-verificare', 'Prima di approvare scegli l''attendibilità: alta, media o fonti discordanti.');
  end if;

  v_prima := v_p.contenuto -> 'prima';
  v_dopo := v_p.contenuto -> 'dopo';
  if jsonb_typeof(v_dopo) is distinct from 'object' then
    perform privato.rifiuta('contenuto-non-valido', 'La proposta non ha il contenuto che serve.');
  end if;

  -- 4. La data di verifica è quella della fonte («verificatoIl»); senza, vale oggi (le proposte di prima).
  v_verificato := coalesce(privato.leggi_data(v_p.fonte ->> 'verificatoIl', 'di verifica'), v_oggi);
  if v_verificato > greatest(v_oggi, v_oggi_italia) then
    perform privato.rifiuta('contenuto-non-valido', 'La data di verifica è nel futuro.');
  end if;

  -- 5. I campi facoltativi dell'incarico: mai stringhe vuote.
  if v_p.tipo in ('nuovo-incarico', 'cambio-ruolo') then
    v_dicitura := nullif(btrim(v_dopo ->> 'dicitura'), '');
    v_responsabile := nullif(btrim(v_dopo ->> 'responsabile'), '');
    if coalesce(jsonb_typeof(v_dopo -> 'area'), 'null') <> 'null' then
      if jsonb_typeof(v_dopo -> 'area') <> 'array' then
        perform privato.rifiuta('contenuto-non-valido', 'L''area geografica deve essere un elenco.');
      end if;
      if exists (select 1 from jsonb_array_elements(v_dopo -> 'area') e where jsonb_typeof(e) <> 'string') then
        perform privato.rifiuta('contenuto-non-valido', 'L''area geografica deve essere un elenco di nomi.');
      end if;
      -- Senza doppioni e senza voci vuote, nell'ordine scritto; nessuna voce = campo vuoto.
      select array_agg(a.nome order by a.posto) into v_area
      from (
        select btrim(e.value) as nome, min(e.ordinality) as posto
        from jsonb_array_elements_text(v_dopo -> 'area') with ordinality e
        where btrim(e.value) <> ''
        group by 1
      ) a;
    end if;
  end if;

  -- 6. La Fonte: si riusa quella uguale, altrimenti se ne crea una con id nuovo.
  if v_p.fonte is null then
    perform privato.rifiuta('fonte-mancante', 'La proposta non ha una fonte.');
  end if;
  v_fonte_tipo := v_p.fonte ->> 'tipo';
  v_fonte_nome := nullif(btrim(v_p.fonte ->> 'nome'), '');
  v_fonte_indirizzo := nullif(btrim(v_p.fonte ->> 'url'), '');
  if v_fonte_nome is null then
    perform privato.rifiuta('fonte-mancante', 'La fonte della proposta non ha un nome.');
  end if;
  if v_fonte_tipo <> 'conferma-interna' and v_fonte_indirizzo is null then
    perform privato.rifiuta('fonte-senza-indirizzo', 'La fonte della proposta non ha un indirizzo.');
  end if;
  select f.id into v_fonte from public.fonti f
  where f.organizzazione_id = p_organizzazione and f.nome = v_fonte_nome and f.tipo = v_fonte_tipo
    and f.indirizzo is not distinct from v_fonte_indirizzo
  order by f.id limit 1;
  if v_fonte is null then
    v_fonte := 'f-' || gen_random_uuid();
    insert into public.fonti (organizzazione_id, id, nome, tipo, indirizzo)
    values (p_organizzazione, v_fonte, v_fonte_nome, v_fonte_tipo, v_fonte_indirizzo);
  end if;

  -- 7. Il dato, secondo il tipo.
  if v_p.tipo = 'nuovo-incarico' then
    v_persona := v_dopo -> 'persona';
    v_club := v_dopo ->> 'clubId';
    v_dalla := v_dopo ->> 'dalla';
    v_inizio := privato.leggi_data(v_dopo ->> 'inizio', 'inizio');
    v_qualifica := nullif(btrim(v_dopo ->> 'qualifica'), '');
    if jsonb_typeof(v_persona) is distinct from 'object' then
      perform privato.rifiuta('contenuto-non-valido', 'Manca la persona.');
    end if;
    if not privato.stagione_valida(v_dalla) then
      perform privato.rifiuta('contenuto-non-valido', 'La stagione di inizio non è valida.');
    end if;
    if v_inizio is not null and privato.stagione_della_data(v_inizio) <> v_dalla then
      perform privato.rifiuta('contenuto-non-valido', 'La data di inizio non cade nella stagione indicata.');
    end if;
    if not exists (select 1 from public.club c where c.organizzazione_id = p_organizzazione and c.id = v_club) then
      perform privato.rifiuta('club-non-trovato', 'Il club indicato non esiste.');
    end if;
    select * into v_ruolo from public.ruoli r where r.id = v_dopo ->> 'ruoloId';
    if not found then
      perform privato.rifiuta('ruolo-non-trovato', 'Il ruolo indicato non esiste.');
    end if;
    if v_qualifica is not null and not v_ruolo.con_qualifica then
      perform privato.rifiuta('contenuto-non-valido', 'Questo ruolo non prevede una squadra seguita.');
    end if;
    -- Ruoli non multipli: un solo titolare. Prima l'uscita di chi c'è, poi il nuovo arrivo.
    if not v_ruolo.multiplo and privato.ruolo_occupato(p_organizzazione, v_club, v_ruolo.id, v_dalla) then
      perform privato.rifiuta('ruolo-occupato', 'Il ruolo è già occupato: proponi prima l''uscita.');
    end if;

    if nullif(v_persona ->> 'id', '') is not null then
      v_persona_id := v_persona ->> 'id';
      if not exists (select 1 from public.persone s where s.organizzazione_id = p_organizzazione and s.id = v_persona_id) then
        perform privato.rifiuta('persona-non-trovata', 'La persona indicata non esiste.');
      end if;
    else
      if nullif(btrim(v_persona ->> 'nome'), '') is null or nullif(btrim(v_persona ->> 'cognome'), '') is null then
        perform privato.rifiuta('contenuto-non-valido', 'Alla persona nuova mancano nome o cognome.');
      end if;
      v_persona_id := 'p-' || gen_random_uuid();
      insert into public.persone (organizzazione_id, id, nome, cognome, nazionalita)
      values (p_organizzazione, v_persona_id, btrim(v_persona ->> 'nome'), btrim(v_persona ->> 'cognome'),
        nullif(btrim(v_persona ->> 'nazionalita'), ''));
    end if;

    -- Chi occupa il ruolo non lo lascia «Vacante»: il dominio non ammette un ruolo con un nome e vacante insieme.
    delete from public.ruoli_vacanti rv
    where rv.organizzazione_id = p_organizzazione and rv.club_id = v_club and rv.ruolo_id = v_ruolo.id
      and rv.stagione >= v_dalla;
    insert into public.incarichi
      (organizzazione_id, id, persona_id, club_id, ruolo_id, dalla, alla, inizio, fine, qualifica,
       dicitura, area_competenza, responsabile, fonte_id, verificato_il, attendibilita)
    values
      (p_organizzazione, 'inc-' || gen_random_uuid(), v_persona_id, v_club, v_ruolo.id, v_dalla, null, v_inizio, null,
       v_qualifica, v_dicitura, v_area, v_responsabile, v_fonte, v_verificato, v_p.attendibilita);

  elsif v_p.tipo = 'uscita' then
    v_fine := privato.leggi_data(v_dopo ->> 'fine', 'fine');
    if v_fine is null then
      perform privato.rifiuta('contenuto-non-valido', 'Manca la data di fine.');
    end if;
    v_alla := coalesce(nullif(v_dopo ->> 'alla', ''), privato.stagione_della_data(v_fine));
    if v_alla <> privato.stagione_della_data(v_fine) then
      perform privato.rifiuta('contenuto-non-valido', 'La data di fine non cade nell''ultima stagione indicata.');
    end if;
    if jsonb_typeof(v_prima) is distinct from 'object' or nullif(v_prima ->> 'incaricoId', '') is null then
      perform privato.rifiuta('contenuto-non-valido', 'Manca l''incarico che finisce.');
    end if;
    perform privato.chiudi_incarico(p_organizzazione, v_prima ->> 'incaricoId', v_fine, v_alla,
      v_fonte, v_p.attendibilita, v_verificato);

  elsif v_p.tipo = 'ruolo-vacante' then
    v_club := v_dopo ->> 'clubId';
    v_stagione := v_dopo ->> 'stagione';
    v_dal := privato.leggi_data(v_dopo ->> 'dal', 'dal');
    if not privato.stagione_valida(v_stagione) then
      perform privato.rifiuta('contenuto-non-valido', 'La stagione non è valida.');
    end if;
    if v_dal is not null and privato.stagione_della_data(v_dal) <> v_stagione then
      perform privato.rifiuta('contenuto-non-valido', 'La data «dal» non cade nella stagione indicata.');
    end if;
    if not exists (select 1 from public.club c where c.organizzazione_id = p_organizzazione and c.id = v_club) then
      perform privato.rifiuta('club-non-trovato', 'Il club indicato non esiste.');
    end if;
    select * into v_ruolo from public.ruoli r where r.id = v_dopo ->> 'ruoloId';
    if not found then
      perform privato.rifiuta('ruolo-non-trovato', 'Il ruolo indicato non esiste.');
    end if;
    if exists (
      select 1 from public.ruoli_vacanti rv
      where rv.organizzazione_id = p_organizzazione and rv.club_id = v_club and rv.ruolo_id = v_ruolo.id
        and rv.stagione = v_stagione
    ) then
      perform privato.rifiuta('vacante-gia-presente', 'Il ruolo è già segnato come vacante.');
    end if;
    -- Se la proposta dice chi ha lasciato il ruolo e quell'incarico è ancora aperto, si chiude con la proposta.
    if jsonb_typeof(v_prima) = 'object' and nullif(v_prima ->> 'incaricoId', '') is not null then
      select * into v_vecchio from public.incarichi i
      where i.organizzazione_id = p_organizzazione and i.id = v_prima ->> 'incaricoId';
      if not found then
        perform privato.rifiuta('incarico-non-trovato', 'L''incarico indicato non esiste più.');
      end if;
      if v_vecchio.club_id <> v_club or v_vecchio.ruolo_id <> v_ruolo.id then
        perform privato.rifiuta('contenuto-non-valido', 'L''incarico indicato non è di questo ruolo e club.');
      end if;
      if v_vecchio.fine is null and (v_vecchio.alla is null or v_vecchio.alla >= v_stagione) then
        v_fine := coalesce(v_dal, v_oggi);
        if privato.stagione_della_data(v_fine) <> v_stagione then
          perform privato.rifiuta('contenuto-non-valido', 'Indica da quando il ruolo è vacante.');
        end if;
        perform privato.chiudi_incarico(p_organizzazione, v_vecchio.id, v_fine, v_stagione,
          v_fonte, v_p.attendibilita, v_verificato);
      end if;
    end if;
    if privato.ruolo_occupato(p_organizzazione, v_club, v_ruolo.id, v_stagione) then
      perform privato.rifiuta('ruolo-con-titolare', 'Il ruolo ha ancora un titolare: proponi prima l''uscita.');
    end if;
    insert into public.ruoli_vacanti
      (organizzazione_id, id, club_id, ruolo_id, stagione, fonte_id, verificato_il, nota, dal)
    values
      (p_organizzazione, 'vac-' || gen_random_uuid(), v_club, v_ruolo.id, v_stagione, v_fonte, v_verificato,
       nullif(btrim(v_dopo ->> 'nota'), ''), v_dal);

  elsif v_p.tipo = 'cambio-ruolo' then
    v_dalla := v_dopo ->> 'dalla';
    v_inizio := privato.leggi_data(v_dopo ->> 'inizio', 'inizio');
    if not privato.stagione_valida(v_dalla) then
      perform privato.rifiuta('contenuto-non-valido', 'La stagione di inizio non è valida.');
    end if;
    if v_inizio is not null and privato.stagione_della_data(v_inizio) <> v_dalla then
      perform privato.rifiuta('contenuto-non-valido', 'La data di inizio non cade nella stagione indicata.');
    end if;
    if jsonb_typeof(v_prima) is distinct from 'object' or nullif(v_prima ->> 'incaricoId', '') is null then
      perform privato.rifiuta('contenuto-non-valido', 'Manca l''incarico che cambia.');
    end if;
    select * into v_ruolo from public.ruoli r where r.id = v_dopo ->> 'ruoloId';
    if not found then
      perform privato.rifiuta('ruolo-non-trovato', 'Il ruolo indicato non esiste.');
    end if;
    -- Con la data esatta il vecchio incarico finisce quel giorno. Senza, finisce con la stagione prima:
    -- una data non si inventa.
    v_vecchio := privato.chiudi_incarico(p_organizzazione, v_prima ->> 'incaricoId', v_inizio,
      case when v_inizio is not null then v_dalla else privato.stagione_precedente(v_dalla) end,
      v_fonte, v_p.attendibilita, v_verificato);
    if v_vecchio.ruolo_id = v_ruolo.id then
      perform privato.rifiuta('contenuto-non-valido', 'Il ruolo nuovo è uguale a quello di prima.');
    end if;
    if not v_ruolo.multiplo and privato.ruolo_occupato(p_organizzazione, v_vecchio.club_id, v_ruolo.id, v_dalla) then
      perform privato.rifiuta('ruolo-occupato', 'Il ruolo è già occupato: proponi prima l''uscita.');
    end if;
    delete from public.ruoli_vacanti rv
    where rv.organizzazione_id = p_organizzazione and rv.club_id = v_vecchio.club_id and rv.ruolo_id = v_ruolo.id
      and rv.stagione >= v_dalla;
    insert into public.incarichi
      (organizzazione_id, id, persona_id, club_id, ruolo_id, dalla, alla, inizio, fine, qualifica,
       dicitura, area_competenza, responsabile, fonte_id, verificato_il, attendibilita)
    values
      (p_organizzazione, 'inc-' || gen_random_uuid(), v_vecchio.persona_id, v_vecchio.club_id, v_ruolo.id, v_dalla,
       null, v_inizio, null, null, v_dicitura, v_area, v_responsabile, v_fonte, v_verificato, v_p.attendibilita);

  else
    perform privato.rifiuta('contenuto-non-valido', 'Tipo di proposta sconosciuto.');
  end if;

  -- 8. La proposta è approvata (chi e quando li mette il trigger `proposte_decisione`) e l'azione resta nel registro.
  update public.proposte p
  set stato = 'approvata', nota = coalesce(nullif(btrim(p_nota), ''), p.nota)
  where p.organizzazione_id = p_organizzazione and p.id = p_id;

  insert into public.registro_azioni (organizzazione_id, utente_id, azione, dettagli)
  values (p_organizzazione, auth.uid(), 'proposta-approvata',
    jsonb_build_object('propostaId', p_id, 'tipo', v_p.tipo));
end
$$;
