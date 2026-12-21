-- 0002: regole di sicurezza (RLS) e privilegi. La 0001 lascia tutto chiuso; qui si apre solo il necessario.
-- anon non riceve niente. Il catalogo non ha nessuna regola di scrittura: si scrive con la semina
-- e, dal blocco 5, con la funzione di approvazione.

-- ---------------------------------------------------------------------------
-- Funzioni di appoggio, in uno schema che l'API non espone
-- ---------------------------------------------------------------------------

create schema privato;
revoke all on schema privato from public;
grant usage on schema privato to authenticated, service_role;

-- security definer: leggono `membri` senza passare dalle sue regole (che le richiamano).
create function privato.organizzazioni_da_membro() returns setof text
language sql stable security definer set search_path = '' as $$
  select m.organizzazione_id from public.membri m
  where m.utente_id = (select auth.uid()) and m.stato = 'attivo'
$$;

create function privato.organizzazioni_da_admin() returns setof text
language sql stable security definer set search_path = '' as $$
  select m.organizzazione_id from public.membri m
  where m.utente_id = (select auth.uid()) and m.stato = 'attivo' and m.ruolo = 'admin'
$$;

-- Membro attivo di almeno un'organizzazione: serve alle tabelle comuni.
create function privato.e_membro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privato.organizzazioni_da_membro())
$$;

-- Le date di un Membro e chi decide una Proposta non le sceglie il client.
create function privato.segna_date_membro() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.stato is distinct from old.stato then
    if new.stato = 'attivo' then
      new.attivato_il = now();
      new.revocato_il = null;
    elsif new.stato = 'revocato' then
      new.revocato_il = now();
    end if;
  end if;
  return new;
end
$$;

create function privato.segna_decisione() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.stato = 'in-attesa' and new.stato <> 'in-attesa' then
    new.decisa_da = auth.uid();
    new.decisa_il = now();
  end if;
  return new;
end
$$;

revoke execute on all functions in schema privato from public, anon;
grant execute on all functions in schema privato to authenticated, service_role;

create trigger membri_date before update on public.membri
  for each row execute function privato.segna_date_membro();
create trigger proposte_decisione before update on public.proposte
  for each row execute function privato.segna_decisione();

-- ---------------------------------------------------------------------------
-- Tabelle comuni: le legge qualsiasi membro attivo
-- ---------------------------------------------------------------------------

grant select on public.paesi, public.competizioni, public.gironi, public.ruoli to authenticated;

create policy lettura_membri on public.paesi for select to authenticated
  using ((select privato.e_membro()));
create policy lettura_membri on public.competizioni for select to authenticated
  using ((select privato.e_membro()));
create policy lettura_membri on public.gironi for select to authenticated
  using ((select privato.e_membro()));
create policy lettura_membri on public.ruoli for select to authenticated
  using ((select privato.e_membro()));

-- ---------------------------------------------------------------------------
-- Tabelle di un'organizzazione: le leggono solo i suoi membri attivi
-- ---------------------------------------------------------------------------

grant select on
  public.organizzazioni, public.club, public.persone, public.fonti, public.incarichi,
  public.ruoli_vacanti, public.periodi_calciatore, public.partecipazioni,
  public.classifiche, public.righe_classifica
to authenticated;

create policy lettura_membri on public.organizzazioni for select to authenticated
  using (id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.club for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.persone for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.fonti for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.incarichi for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.ruoli_vacanti for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.periodi_calciatore for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.partecipazioni for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.classifiche for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));
create policy lettura_membri on public.righe_classifica for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_membro()));

-- ---------------------------------------------------------------------------
-- Membri: ognuno legge la propria riga; l'Admin legge la sua organizzazione e cambia ruolo e stato.
-- Inviti e cancellazioni arrivano con il blocco 4 (funzione lato server).
-- ---------------------------------------------------------------------------

grant select on public.membri to authenticated;
grant update (ruolo, stato) on public.membri to authenticated;

create policy lettura_propria_o_admin on public.membri for select to authenticated
  using (
    utente_id = (select auth.uid())
    or organizzazione_id in (select privato.organizzazioni_da_admin())
  );
create policy modifica_admin on public.membri for update to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_admin()))
  with check (organizzazione_id in (select privato.organizzazioni_da_admin()));

-- ---------------------------------------------------------------------------
-- Proposte: solo gli Admin della propria organizzazione.
-- «approvata» non la può scrivere nessun client: la scriverà la funzione di approvazione (blocco 5),
-- insieme al dato nel catalogo. Una Proposta già decisa non si tocca più, e nessuna si cancella.
-- ---------------------------------------------------------------------------

grant select on public.proposte to authenticated;
grant insert (organizzazione_id, id, tipo, contenuto, fonte, attendibilita, nota)
  on public.proposte to authenticated;
grant update (tipo, contenuto, fonte, attendibilita, nota, stato)
  on public.proposte to authenticated;

create policy lettura_admin on public.proposte for select to authenticated
  using (organizzazione_id in (select privato.organizzazioni_da_admin()));
create policy inserimento_admin on public.proposte for insert to authenticated
  with check (
    organizzazione_id in (select privato.organizzazioni_da_admin())
    and creata_da = (select auth.uid())
    and stato = 'in-attesa'
  );
create policy modifica_admin on public.proposte for update to authenticated
  using (
    organizzazione_id in (select privato.organizzazioni_da_admin())
    and stato = 'in-attesa'
  )
  with check (
    organizzazione_id in (select privato.organizzazioni_da_admin())
    and stato in ('in-attesa', 'scartata')
  );

-- registro_azioni: nessuna regola e nessun privilegio fino al blocco 3.
