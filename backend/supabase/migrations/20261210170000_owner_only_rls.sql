-- Nur das Besitzer-Konto sieht und ändert Daten (Review P19, Absicherung in der Tiefe).
-- Bisher galt „jedes angemeldete Konto darf alles“; geschützt hat allein, dass niemand ein Konto anlegen kann.
--
-- Besitzer = das eine vorhandene Konto. Gibt es mehr als eines, bricht die Migration ab, statt zu raten:
-- dann den Besitzer von Hand in private.app_owner eintragen und die Migration erneut laufen lassen.
-- In einer leeren Datenbank (lokal, CI) wird das erste angelegte Konto Besitzer.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists private.app_owner (
  user_id uuid primary key references auth.users (id) on delete cascade
);
revoke all on private.app_owner from public, anon, authenticated;
grant select on private.app_owner to authenticated;
alter table private.app_owner enable row level security;
create policy "eigene Zeile" on private.app_owner for select to authenticated using (user_id = (select auth.uid()));

do $$
begin
  if (select count(*) from private.app_owner) = 0 then
    if (select count(*) from auth.users) > 1 then
      raise exception 'Mehr als ein Konto in auth.users: Besitzer bitte von Hand in private.app_owner eintragen.';
    end if;
    insert into private.app_owner (user_id) select id from auth.users;
  end if;
end $$;

create or replace function private.claim_first_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.app_owner (user_id)
  select new.id where not exists (select 1 from private.app_owner);
  return new;
end $$;
revoke all on function private.claim_first_owner() from public, anon, authenticated;

drop trigger if exists first_user_is_owner on auth.users;
create trigger first_user_is_owner after insert on auth.users
  for each row execute function private.claim_first_owner();

create or replace function private.is_owner() returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from private.app_owner where user_id = (select auth.uid()));
$$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

-- Alle bisherigen „using (true)“-Regeln für angemeldete Konten auf den Besitzer einschränken.
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname, cmd from pg_policies
    where schemaname = 'public' and 'authenticated' = any (roles) and qual = 'true'
  loop
    if p.cmd in ('ALL', 'UPDATE') then
      execute format('alter policy %I on %I.%I using ((select private.is_owner())) with check ((select private.is_owner()))', p.policyname, p.schemaname, p.tablename);
    else
      execute format('alter policy %I on %I.%I using ((select private.is_owner()))', p.policyname, p.schemaname, p.tablename);
    end if;
  end loop;
end $$;

alter policy "authenticated access to plant photos" on storage.objects
  using (bucket_id = 'plant-photos' and (select private.is_owner()))
  with check (bucket_id = 'plant-photos' and (select private.is_owner()));

-- Wächter: keine Regel für angemeldete Konten darf mehr „true“ sein.
do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'public' and 'authenticated' = any (roles) and (qual = 'true' or with_check = 'true')) then
    raise exception 'Es gibt noch RLS-Regeln ohne Besitzerprüfung.';
  end if;
end $$;
