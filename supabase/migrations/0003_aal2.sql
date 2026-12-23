-- 0003: la seconda verifica (2FA) vale anche per il database.
-- Chi ha solo la password ha una sessione `aal1`: il database la rifiuta, anche se qualcuno scrive a mano
-- richieste all'API senza passare dall'app. Il livello `aal` sta nel JWT (docs Supabase) e lo legge `auth.jwt()`.
--
-- Tutte le regole di lettura e scrittura passano da queste due funzioni (e da `e_membro`, che usa la prima):
-- se non restituiscono righe, le tabelle restano vuote e non si scrive niente. Con `create or replace`
-- privilegi e revoche della 0002 restano come sono.

create or replace function privato.organizzazioni_da_membro() returns setof text
language sql stable security definer set search_path = '' as $$
  select m.organizzazione_id from public.membri m
  where m.utente_id = (select auth.uid()) and m.stato = 'attivo'
    and (select auth.jwt()->>'aal') = 'aal2'
$$;

create or replace function privato.organizzazioni_da_admin() returns setof text
language sql stable security definer set search_path = '' as $$
  select m.organizzazione_id from public.membri m
  where m.utente_id = (select auth.uid()) and m.stato = 'attivo' and m.ruolo = 'admin'
    and (select auth.jwt()->>'aal') = 'aal2'
$$;

-- Anche la propria riga di `membri` (da cui l'app legge il ruolo) si vede solo a `aal2`:
-- con la sola password il database non dà niente, nemmeno quella.
drop policy lettura_propria_o_admin on public.membri;
create policy lettura_propria_o_admin on public.membri for select to authenticated
  using (
    (select auth.jwt()->>'aal') = 'aal2'
    and (
      utente_id = (select auth.uid())
      or organizzazione_id in (select privato.organizzazioni_da_admin())
    )
  );
