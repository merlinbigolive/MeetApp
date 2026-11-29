-- MEEi Public User ID: initial six-digit assignment and permanent reservation.
-- Repository proposal only. Apply to a disposable/staging Supabase project first.
-- This migration does NOT implement ID changes, SVIP points, Premium billing, or expiry reversion.

create schema if not exists private;

create table if not exists private.public_user_id_reservations (
  public_user_id text primary key,
  owner_user_id uuid not null,
  is_original boolean not null default false,
  reserved_at timestamptz not null default now(),
  constraint public_user_id_reservations_format
    check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456')
);

create unique index if not exists public_user_id_one_original_per_owner
  on private.public_user_id_reservations(owner_user_id)
  where is_original;

alter table private.public_user_id_reservations enable row level security;
revoke all on table private.public_user_id_reservations from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;

alter table public.profiles
  add column if not exists public_user_id text,
  add column if not exists original_public_user_id text;

-- The reservation registry intentionally has no cascading FK to auth.users:
-- deleting an account must not make any previously issued ID available again.

do $backfill$
declare
  v_profile record;
  v_candidate text;
  v_reserved boolean;
begin
  for v_profile in
    select id from public.profiles
    where public_user_id is null or original_public_user_id is null
    order by created_at, id
  loop
    loop
      v_candidate := (100000 + floor(random() * 900000)::integer)::text;
      if v_candidate = '123456' then
        continue;
      end if;

      insert into private.public_user_id_reservations
        (public_user_id, owner_user_id, is_original)
      values (v_candidate, v_profile.id, true)
      on conflict do nothing;

      get diagnostics v_reserved = row_count;
      exit when v_reserved;
    end loop;

    update public.profiles
      set public_user_id = v_candidate,
          original_public_user_id = v_candidate
      where id = v_profile.id;
  end loop;
end
$backfill$;

create unique index if not exists profiles_public_user_id_unique
  on public.profiles(public_user_id);

alter table public.profiles
  add constraint profiles_public_user_id_format
    check (public_user_id ~ '^[A-Za-z0-9]{4,6}$' and public_user_id <> '123456'),
  add constraint profiles_original_public_user_id_format
    check (original_public_user_id ~ '^[0-9]{6}$' and original_public_user_id <> '123456');

create or replace function private.assign_initial_public_user_id()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_candidate text;
  v_inserted integer;
begin
  if auth.uid() is distinct from new.id then
    raise exception 'A profile may only receive an initial Public User ID for the signed-in account'
      using errcode = '42501';
  end if;

  loop
    v_candidate := (100000 + floor(random() * 900000)::integer)::text;
    if v_candidate = '123456' then
      continue;
    end if;

    insert into private.public_user_id_reservations
      (public_user_id, owner_user_id, is_original)
    values (v_candidate, new.id, true)
    on conflict do nothing;

    get diagnostics v_inserted = row_count;
    exit when v_inserted = 1;
  end loop;

  new.public_user_id := v_candidate;
  new.original_public_user_id := v_candidate;
  return new;
end
$function$;

revoke all on function private.assign_initial_public_user_id() from public, anon, authenticated;

drop trigger if exists profiles_assign_initial_public_user_id on public.profiles;
create trigger profiles_assign_initial_public_user_id
before insert on public.profiles
for each row
when (new.public_user_id is null or new.original_public_user_id is null)
execute function private.assign_initial_public_user_id();

create or replace function private.prevent_direct_public_user_id_change()
returns trigger
language plpgsql
set search_path = pg_catalog
as $function$
begin
  if new.public_user_id is distinct from old.public_user_id
     or new.original_public_user_id is distinct from old.original_public_user_id then
    raise exception 'Public User ID changes must use the approved secure server-side workflow'
      using errcode = '42501';
  end if;
  return new;
end
$function$;

revoke all on function private.prevent_direct_public_user_id_change() from public, anon, authenticated;

drop trigger if exists profiles_prevent_direct_public_user_id_change on public.profiles;
create trigger profiles_prevent_direct_public_user_id_change
before update of public_user_id, original_public_user_id on public.profiles
for each row
execute function private.prevent_direct_public_user_id_change();

comment on column public.profiles.public_user_id is
  'Current public-facing identifier. Initial assignment is six numeric digits; future custom IDs require a separately approved secure RPC.';
comment on column public.profiles.original_public_user_id is
  'Immutable original six-digit numeric identifier; remains reserved to its owner.';
