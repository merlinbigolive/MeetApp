-- MEEi alphanumeric Public User ID allocation and free-change foundation.
-- Run after schema.sql and supabase_profile_access_privilege_hardening.sql.
-- Test in a disposable Supabase project first. Do NOT run in production without
-- explicit owner approval. This script does not enable SVIP billing or point spending.

create schema if not exists private;
revoke create on schema private from public, anon, authenticated, service_role;
alter table public.profiles
  add column if not exists public_user_id varchar(6);

create table if not exists private.public_user_id_registry (
  public_user_id varchar(6) primary key
    check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi public 4–6 character alphanumeric User ID. New accounts receive a six-digit numeric ID; custom changes may use letters and/or numbers.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi public 4–6 character alphanumeric User ID. New accounts receive a six-digit numeric ID; custom changes may use letters and/or numbers.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456'),
  owner_user_id uuid not null,
  reservation_kind text not null check (reservation_kind in ('original', 'replacement')),
  reserved_at timestamptz not null default now(),
  is_current boolean not null default true
);

-- Never cascade-delete registry rows: retired IDs remain reserved forever,
-- including after an account is deleted.
create unique index if not exists public_user_id_one_current_per_owner
  on private.public_user_id_registry (owner_user_id)
  where is_current;

create table if not exists private.public_user_id_accounts (
  owner_user_id uuid primary key,
  original_public_user_id varchar(6) not null unique
    references private.public_user_id_registry(public_user_id),
  last_free_change_at timestamptz
);

create table if not exists private.public_user_id_history (
  id bigint generated always as identity primary key,
  owner_user_id uuid not null,
  old_public_user_id varchar(6) not null,
  new_public_user_id varchar(6) not null,
  change_method text not null check (change_method in ('initial_assignment', 'free_change', 'svip_change', 'svip_reset')),
  points_deducted integer not null default 0 check (points_deducted >= 0),
  changed_at timestamptz not null default now()
);

alter table private.public_user_id_registry enable row level security;
alter table private.public_user_id_accounts enable row level security;
alter table private.public_user_id_history enable row level security;
revoke all on table
  private.public_user_id_registry,
  private.public_user_id_accounts,
  private.public_user_id_history
from public, anon, authenticated, service_role;
revoke all on sequence private.public_user_id_history_id_seq from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id(p_user_id uuid)
returns varchar(6)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  candidate varchar(6);
  inserted_rows integer;
  attempt integer;
begin
  if p_user_id is null then
    raise exception 'A profile owner is required.';
  end if;

  -- A deleted-and-recreated profile must retain the account's currently
  -- active ID, not revert to its original ID after a free change.
  select r.public_user_id
    into candidate
  from private.public_user_id_registry r
  where r.owner_user_id = p_user_id
    and r.is_current = true
  for update;

  if candidate is not null then
    if not exists (
      select 1 from private.public_user_id_accounts a
      where a.owner_user_id = p_user_id
    ) then
      select r.public_user_id
        into candidate
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.reservation_kind = 'original'
      for update;

      if candidate is null then
        raise exception 'Current Public User ID exists without an original reservation.';
      end if;

      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);
    end if;
    return (
      select r.public_user_id
      from private.public_user_id_registry r
      where r.owner_user_id = p_user_id
        and r.is_current = true
    );
  end if;

  -- Recover an account whose profile and current registry marker were removed
  -- by restoring its original reservation, never a retired replacement.
  select a.original_public_user_id
    into candidate
  from private.public_user_id_accounts a
  where a.owner_user_id = p_user_id
  for update;

  if candidate is null then
    -- Also recover safely if an interrupted setup left the original registry
    -- row but not the matching account record.
    select r.public_user_id
      into candidate
    from private.public_user_id_registry r
    where r.owner_user_id = p_user_id
      and r.reservation_kind = 'original'
    for update;
  end if;

  if candidate is not null then
    update private.public_user_id_registry
    set is_current = true
    where public_user_id = candidate
      and owner_user_id = p_user_id;

    insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
    values (p_user_id, candidate)
    on conflict (owner_user_id) do nothing;
    return candidate;
  end if;

  for attempt in 1..500 loop
    candidate := lpad((floor(random() * 900000)::integer + 100000)::text, 6, '0');
    if candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_registry
      (public_user_id, owner_user_id, reservation_kind, is_current)
    values (candidate, p_user_id, 'original', true)
    on conflict (public_user_id) do nothing;

    get diagnostics inserted_rows = row_count;
    if inserted_rows = 1 then
      insert into private.public_user_id_accounts (owner_user_id, original_public_user_id)
      values (p_user_id, candidate);

      insert into private.public_user_id_history
        (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
      values (p_user_id, candidate, candidate, 'initial_assignment', 0);

      return candidate;
    end if;
  end loop;

  raise exception 'Unable to allocate a unique Public User ID. Please retry.';
end;
$$;
revoke all on function private.assign_public_user_id(uuid) from public, anon, authenticated, service_role;

create or replace function private.assign_public_user_id_before_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if new.public_user_id is not null then
    raise exception 'Public User IDs are assigned by MEEi and cannot be supplied by clients.';
  end if;

  new.public_user_id := private.assign_public_user_id(new.id);
  return new;
end;
$$;
revoke all on function private.assign_public_user_id_before_profile_insert() from public, anon, authenticated, service_role;

drop trigger if exists profiles_assign_public_user_id on public.profiles;
create trigger profiles_assign_public_user_id
before insert on public.profiles
for each row
execute function private.assign_public_user_id_before_profile_insert();

create or replace function private.guard_public_user_id_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.public_user_id is distinct from old.public_user_id
     and coalesce(current_setting('meei.allow_public_user_id_write', true), '') <> 'on' then
    raise exception 'Public User IDs can only be changed through the approved MEEi database action.';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_public_user_id_update() from public, anon, authenticated, service_role;

drop trigger if exists profiles_guard_public_user_id_update on public.profiles;
create trigger profiles_guard_public_user_id_update
before update of public_user_id on public.profiles
for each row
execute function private.guard_public_user_id_update();

revoke update on table public.profiles from anon, authenticated;

-- Fail closed if a pre-existing public ID has no matching permanent owner reservation.
do $$
begin
  if exists (
    select 1
    from public.profiles p
    left join private.public_user_id_registry r
      on r.public_user_id = p.public_user_id
     and r.owner_user_id = p.id
    where p.public_user_id is not null
      and r.public_user_id is null
  ) then
    raise exception 'Existing Public User IDs do not match the permanent reservation registry. Resolve them before continuing.';
  end if;

  if exists (
    select p.public_user_id
    from public.profiles p
    where p.public_user_id is not null
    group by p.public_user_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate existing Public User IDs must be resolved before continuing.';
  end if;
end;
$$;

-- Backfill existing profiles before making the public ID mandatory.
do $$
declare
  profile_row record;
  assigned_id varchar(6);
begin
  perform set_config('meei.allow_public_user_id_write', 'on', true);
  for profile_row in
    select p.id
    from public.profiles p
    where p.public_user_id is null
    order by p.created_at, p.id
  loop
    assigned_id := private.assign_public_user_id(profile_row.id);
    update public.profiles
    set public_user_id = assigned_id
    where id = profile_row.id;
  end loop;
end;
$$;

alter table public.profiles
  alter column public_user_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_public_user_id_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_public_user_id_format_check
      check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
 and public_user_id <> '123456');
  end if;
end;
$$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles (public_user_id);

create or replace function private.change_public_user_id(p_new_id text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  actor_id uuid := auth.uid();
  current_id varchar(6);
  original_id varchar(6);
  reserved_owner uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required.';
  end if;

  p_new_id := lower(btrim(p_new_id));
  if p_new_id is null or p_new_id !~ '^[a-z0-9]{4,6}$' then
    raise exception 'Public User ID must contain 4 to 6 letters or numbers.';
  end if;

  if p_new_id = '123456' then
    raise exception '123456 is permanently reserved by MEEi.';
  end if;

  select p.public_user_id
    into current_id
  from public.profiles p
  where p.id = actor_id
  for update;

  if current_id is null then
    raise exception 'Profile or Public User ID not found.';
  end if;

  if p_new_id = current_id then
    raise exception 'This is already your current Public User ID.';
  end if;

  select a.original_public_user_id
    into original_id
  from private.public_user_id_accounts a
  where a.owner_user_id = actor_id
  for update;

  if original_id is null then
    raise exception 'Original Public User ID reservation is missing. Contact MEEi support.';
  end if;

  if exists (
    select 1
    from private.public_user_id_accounts a
    where a.owner_user_id = actor_id
      and a.last_free_change_at is not null
      and a.last_free_change_at > now() - interval '6 months'
  ) then
    raise exception 'A free Public User ID change is available once every six months.';
  end if;

  -- The registry also contains retired IDs. An ID can only be reactivated by
  -- its original owner; no retired ID is ever transferred to another account.
  select r.owner_user_id
    into reserved_owner
  from private.public_user_id_registry r
  where r.public_user_id = p_new_id
  for update;

  if reserved_owner is not null and reserved_owner <> actor_id then
    raise exception 'This Public User ID is unavailable.';
  end if;

  update private.public_user_id_registry
  set is_current = false
  where owner_user_id = actor_id
    and is_current = true;

  insert into private.public_user_id_registry as registry
    (public_user_id, owner_user_id, reservation_kind, is_current)
  values (p_new_id, actor_id, 'replacement', true)
  on conflict (public_user_id) do update
    set is_current = true
    where registry.owner_user_id = actor_id;

  if not exists (
    select 1
    from private.public_user_id_registry r
    where r.public_user_id = p_new_id
      and r.owner_user_id = actor_id
      and r.is_current = true
  ) then
    raise exception 'This Public User ID was claimed by another account. Please choose another.';
  end if;

  perform set_config('meei.allow_public_user_id_write', 'on', true);

  update public.profiles
  set public_user_id = p_new_id
  where id = actor_id;

  update private.public_user_id_accounts
  set last_free_change_at = now()
  where owner_user_id = actor_id;

  insert into private.public_user_id_history
    (owner_user_id, old_public_user_id, new_public_user_id, change_method, points_deducted)
  values (actor_id, current_id, p_new_id, 'free_change', 0);

  return p_new_id;
end;
$$;
revoke all on function private.change_public_user_id(text) from public, anon, service_role;

-- Public RPC is invoker-rights; the private implementation checks auth.uid()
-- and runs with its tightly scoped owner privileges.
create or replace function public.change_public_user_id(p_new_id text)
returns text
language sql
security invoker
set search_path = pg_catalog, public, private
as $$
  select private.change_public_user_id(p_new_id);
$$;
revoke all on function public.change_public_user_id(text) from public, anon, service_role;
grant usage on schema private to authenticated;
grant execute on function private.change_public_user_id(text) to authenticated;
grant execute on function public.change_public_user_id(text) to authenticated;

comment on column public.profiles.public_user_id is
  'MEEi Public User ID. New accounts receive a six-digit numeric ID; custom changes accept 4–6 alphanumeric characters and are handled only by trusted database functions.';
comment on table private.public_user_id_registry is
  'Permanent reservation registry. Never delete or transfer an ID, including IDs belonging to deleted accounts.';
comment on table private.public_user_id_accounts is
  'Protected original Public User ID and free-change cooldown state.';
comment on table private.public_user_id_history is
  'Append-only audit history for numeric Public User ID assignment and changes.';
