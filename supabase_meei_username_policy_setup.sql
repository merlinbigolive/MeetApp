-- MEEi username policy and official-name reservation.
-- Run only in an isolated Supabase test project after the base schema is installed.
-- Usernames are stored lowercase, 4-6 alphanumeric characters, and protected by a database trigger.

create table if not exists public.reserved_usernames (
  normalized_name text primary key,
  reservation_group text not null check (reservation_group in ('brand', 'moderation')),
  note text not null default ''
);

insert into public.reserved_usernames (normalized_name, reservation_group, note) values
  ('meei', 'brand', 'Official MEEi brand'),
  ('meeiapp', 'brand', 'Official MEEi app identity'),
  ('meeiofficial', 'brand', 'Official MEEi identity'),
  ('meeisvip', 'brand', 'Official MEEi SVIP identity'),
  ('svipteam', 'moderation', 'Official SVIP Team identity'),
  ('meeimoderation', 'moderation', 'MEEi Moderation Team'),
  ('meeimoderationteam', 'moderation', 'MEEi Moderation Team'),
  ('livehouse', 'brand', 'Official MEEi Live House account; canonical display name LiveHouse'),
  ('moderation', 'moderation', 'Moderation Team'),
  ('moderationteam', 'moderation', 'Moderation Team'),
  ('123456', 'brand', 'Permanently reserved MEEi identifier; blocked as username and numeric public User ID')
on conflict (normalized_name) do update
set reservation_group = excluded.reservation_group,
    note = excluded.note;

alter table public.reserved_usernames enable row level security;
revoke all on public.reserved_usernames from anon, authenticated;
grant all on public.reserved_usernames to service_role;

-- Stop safely if an existing account already uses a reserved identity.
do $$
declare
  conflicting_names text;
begin
  select string_agg(p.username, ', ' order by p.username)
    into conflicting_names
  from public.profiles p
  where regexp_replace(lower(btrim(p.username)), '[^a-z0-9]', '', 'g') ~ '^meei[0-9]+$'
     or exists (
       select 1
       from public.reserved_usernames r
       where r.normalized_name =
         regexp_replace(lower(btrim(p.username)), '[^a-z0-9]', '', 'g')
     );

  if conflicting_names is not null then
    raise exception 'Reserved MEEi usernames are already in use by existing profiles: %. Resolve these accounts before running this migration.', conflicting_names;
  end if;
end;
$$;

-- Stop rather than silently leaving existing profiles outside the new format.
do $$
declare
  invalid_names text;
begin
  select string_agg(p.username, ', ' order by p.username)
    into invalid_names
  from public.profiles p
  where (lower(btrim(p.username)) !~ '^[a-z0-9]{4,6}

  if invalid_names is not null then
    raise exception 'Existing profiles have usernames outside the new 4-6 character policy or use reserved 123456: %. Resolve these accounts before running this SQL.', invalid_names;
  end if;
end;
$$;

-- Prevent duplicate usernames that differ only by case.
do $$
begin
  if exists (
    select lower(username)
    from public.profiles
    group by lower(username)
    having count(*) > 1
  ) then
    raise exception 'Cannot add case-insensitive username uniqueness: duplicate usernames differing only by letter case already exist. Resolve those duplicates, then rerun this SQL.';
  end if;
end;
$$;

create or replace function public.enforce_meei_username_policy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if new.username is null then
    raise exception 'Username is required.';
  end if;

  new.username := lower(btrim(new.username));

  if new.username !~ '^[a-z0-9]+

  normalized := new.username;

  if normalized = '123456' then
    raise exception 'The identifier 123456 is permanently reserved by MEEi and cannot be claimed.';
  end if;

  -- Reserve MEEI followed by digits for official country-code identities.
  if request_role <> 'service_role' then
    if normalized ~ '^meei[0-9]+$'
       or exists (
         select 1
         from public.reserved_usernames r
         where r.normalized_name = normalized
       ) then
      raise exception 'This username is reserved for the official MEEi or Moderation Team account.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_meei_username_policy on public.profiles;
create trigger profiles_enforce_meei_username_policy
before insert or update of username on public.profiles
for each row execute function public.enforce_meei_username_policy();

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

comment on table public.reserved_usernames is
  'Private reservation registry for official MEEi brand and Moderation Team usernames. Do not grant client read access.';
comment on function public.enforce_meei_username_policy() is
  'Normalizes usernames to lowercase, enforces 4-6 alphanumeric characters for ordinary accounts, permits only the service-managed livehouse reserved exception, and blocks reserved MEEi identities including 123456 on ordinary profile writes.';

         and lower(btrim(p.username)) <> 'livehouse')
     or lower(btrim(p.username)) = '123456';

  if invalid_names is not null then
    raise exception 'Existing profiles have usernames outside the new 4-6 character policy or use reserved 123456: %. Resolve these accounts before running this SQL.', invalid_names;
  end if;
end;
$$;

-- Prevent duplicate usernames that differ only by case.
do $$
begin
  if exists (
    select lower(username)
    from public.profiles
    group by lower(username)
    having count(*) > 1
  ) then
    raise exception 'Cannot add case-insensitive username uniqueness: duplicate usernames differing only by letter case already exist. Resolve those duplicates, then rerun this SQL.';
  end if;
end;
$$;

create or replace function public.enforce_meei_username_policy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if new.username is null then
    raise exception 'Username is required.';
  end if;

  new.username := lower(btrim(new.username));

  if char_length(new.username) not between 4 and 6
     or new.username !~ '^[a-z0-9]+$' then
    raise exception 'Username must be 4-6 characters and contain only letters or numbers. Spaces and symbols are not allowed.';
  end if;

  normalized := new.username;

  if normalized = '123456' then
    raise exception 'The identifier 123456 is permanently reserved by MEEi and cannot be claimed.';
  end if;

  -- Reserve MEEI followed by digits for official country-code identities.
  if request_role <> 'service_role' then
    if normalized ~ '^meei[0-9]+$'
       or exists (
         select 1
         from public.reserved_usernames r
         where r.normalized_name = normalized
       ) then
      raise exception 'This username is reserved for the official MEEi or Moderation Team account.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_meei_username_policy on public.profiles;
create trigger profiles_enforce_meei_username_policy
before insert or update of username on public.profiles
for each row execute function public.enforce_meei_username_policy();

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

comment on table public.reserved_usernames is
  'Private reservation registry for official MEEi brand and Moderation Team usernames. Do not grant client read access.';
comment on function public.enforce_meei_username_policy() is
  'Normalizes usernames to lowercase, enforces 4-6 alphanumeric characters, and blocks reserved MEEi identities including 123456 on every profile insert/update.';

     or (
       char_length(new.username) not between 4 and 6
       and not (request_role = 'service_role' and new.username = 'livehouse')
     ) then
    raise exception 'Username must be 4-6 characters and contain only letters or numbers, except the service-managed official LiveHouse identity.';
  end if;

  normalized := new.username;

  if normalized = '123456' then
    raise exception 'The identifier 123456 is permanently reserved by MEEi and cannot be claimed.';
  end if;

  -- Reserve MEEI followed by digits for official country-code identities.
  if request_role <> 'service_role' then
    if normalized ~ '^meei[0-9]+$'
       or exists (
         select 1
         from public.reserved_usernames r
         where r.normalized_name = normalized
       ) then
      raise exception 'This username is reserved for the official MEEi or Moderation Team account.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_meei_username_policy on public.profiles;
create trigger profiles_enforce_meei_username_policy
before insert or update of username on public.profiles
for each row execute function public.enforce_meei_username_policy();

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

comment on table public.reserved_usernames is
  'Private reservation registry for official MEEi brand and Moderation Team usernames. Do not grant client read access.';
comment on function public.enforce_meei_username_policy() is
  'Normalizes usernames to lowercase, enforces 4-6 alphanumeric characters, and blocks reserved MEEi identities including 123456 on every profile insert/update.';

         and lower(btrim(p.username)) <> 'livehouse')
     or lower(btrim(p.username)) = '123456';

  if invalid_names is not null then
    raise exception 'Existing profiles have usernames outside the new 4-6 character policy or use reserved 123456: %. Resolve these accounts before running this SQL.', invalid_names;
  end if;
end;
$$;

-- Prevent duplicate usernames that differ only by case.
do $$
begin
  if exists (
    select lower(username)
    from public.profiles
    group by lower(username)
    having count(*) > 1
  ) then
    raise exception 'Cannot add case-insensitive username uniqueness: duplicate usernames differing only by letter case already exist. Resolve those duplicates, then rerun this SQL.';
  end if;
end;
$$;

create or replace function public.enforce_meei_username_policy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  request_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if new.username is null then
    raise exception 'Username is required.';
  end if;

  new.username := lower(btrim(new.username));

  if char_length(new.username) not between 4 and 6
     or new.username !~ '^[a-z0-9]+$' then
    raise exception 'Username must be 4-6 characters and contain only letters or numbers. Spaces and symbols are not allowed.';
  end if;

  normalized := new.username;

  if normalized = '123456' then
    raise exception 'The identifier 123456 is permanently reserved by MEEi and cannot be claimed.';
  end if;

  -- Reserve MEEI followed by digits for official country-code identities.
  if request_role <> 'service_role' then
    if normalized ~ '^meei[0-9]+$'
       or exists (
         select 1
         from public.reserved_usernames r
         where r.normalized_name = normalized
       ) then
      raise exception 'This username is reserved for the official MEEi or Moderation Team account.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_enforce_meei_username_policy on public.profiles;
create trigger profiles_enforce_meei_username_policy
before insert or update of username on public.profiles
for each row execute function public.enforce_meei_username_policy();

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

comment on table public.reserved_usernames is
  'Private reservation registry for official MEEi brand and Moderation Team usernames. Do not grant client read access.';
comment on function public.enforce_meei_username_policy() is
  'Normalizes usernames to lowercase, enforces 4-6 alphanumeric characters, and blocks reserved MEEi identities including 123456 on every profile insert/update.';
