-- MEEi Games birthday and admin announcement marquee.
-- DRAFT ONLY: not applied to any Supabase project.
--
-- Privacy:
--   * Only birthday month and day are stored in private.games_birthday_profiles; the birth year is never stored.
--   * Users can update only their own birthday through a JWT-verified Edge Function.
--   * Only opted-in users' username and country code are returned to the ticker.
--   * The ticker never receives a date of birth or birth year.
--   * Admin write actions fail closed until protected main_admin/country_admin role assignments are wired and audited.
--   * All RPCs are service_role-only; the service-role key must remain server-side.

create schema if not exists private;

create table if not exists private.games_birthday_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birthday_month smallint not null,
  birthday_day smallint not null,
  opted_in boolean not null default false,
  time_zone text not null default 'UTC',
  updated_at timestamptz not null default now(),
  constraint games_birthday_profiles_month_range
    check (birthday_month between 1 and 12),
  constraint games_birthday_profiles_day_range
    check (birthday_day between 1 and 31),
  constraint games_birthday_profiles_timezone_not_empty
    check (length(btrim(time_zone)) between 1 and 80)
);

create table if not exists private.games_marquee_announcements (
  id uuid primary key default gen_random_uuid(),
  game_scope text not null check (game_scope in ('ludo', 'chess', 'both')),
  message text not null check (char_length(btrim(message)) between 1 and 240),
  is_active boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  deleted_at timestamptz,
  constraint games_marquee_announcement_schedule
    check (ends_at is null or ends_at > starts_at),
  constraint games_marquee_announcement_plain_text
    check (message !~ '[[:cntrl:]]')
);

create table if not exists private.games_marquee_audit (
  id bigint generated always as identity primary key,
  announcement_id uuid not null,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('created', 'updated', 'published', 'paused', 'deleted')),
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists games_birthday_profiles_opted_in_idx
  on private.games_birthday_profiles (opted_in, time_zone)
  where opted_in = true;

create index if not exists games_marquee_active_schedule_idx
  on private.games_marquee_announcements (game_scope, starts_at, ends_at)
  where is_active = true and deleted_at is null;

create index if not exists games_marquee_audit_announcement_idx
  on private.games_marquee_audit (announcement_id, created_at desc);

alter table private.games_birthday_profiles enable row level security;
alter table private.games_marquee_announcements enable row level security;
alter table private.games_marquee_audit enable row level security;

revoke all on schema private from anon, authenticated;
grant usage on schema private to service_role;
grant all on private.games_birthday_profiles,
  private.games_marquee_announcements, private.games_marquee_audit to service_role;
grant usage, select on all sequences in schema private to service_role;

create or replace function public.games_marquee_set_my_birthday(
  p_user_id uuid,
  p_birthday_month smallint,
  p_birthday_day smallint,
  p_opted_in boolean,
  p_time_zone text default 'UTC'
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_opted_in is null then
    raise exception 'Invalid birthday settings' using errcode = '22023';
  end if;

  if p_birthday_month is null or p_birthday_day is null then
    if p_opted_in then
      raise exception 'A birthday month and day are required to enable birthday display' using errcode = '22023';
    end if;
    if p_birthday_month is not null or p_birthday_day is not null then
      raise exception 'Birthday month and day must both be provided' using errcode = '22023';
    end if;
    delete from private.games_birthday_profiles where user_id = p_user_id;
    return;
  end if;

  if p_birthday_month not between 1 and 12 or p_birthday_day not between 1 and 31 then
    raise exception 'Birthday month/day is outside the supported range' using errcode = '22023';
  end if;
  begin
    perform make_date(2000, p_birthday_month, p_birthday_day);
  exception when others then
    raise exception 'Invalid birthday month/day' using errcode = '22023';
  end;
  if p_time_zone is null or length(btrim(p_time_zone)) not between 1 and 80
     or not exists (select 1 from pg_timezone_names where name = p_time_zone) then
    raise exception 'A valid IANA time zone is required' using errcode = '22023';
  end if;

  insert into private.games_birthday_profiles(user_id, birthday_month, birthday_day, opted_in, time_zone, updated_at)
  values (p_user_id, p_birthday_month, p_birthday_day, p_opted_in, p_time_zone, now())
  on conflict (user_id) do update
    set birthday_month = excluded.birthday_month,
        birthday_day = excluded.birthday_day,
        opted_in = excluded.opted_in,
        time_zone = excluded.time_zone,
        updated_at = now();
end;
$$;

-- This feed exposes no date of birth or birth year. Birthday rows are included
-- only for users who explicitly opted in. Each person's local date is derived
-- from their own saved IANA time zone; profile username/country are canonical.
create or replace function public.games_marquee_get_feed(p_game_type text)
returns table (
  item_id text,
  item_type text,
  username text,
  country_code text,
  message text,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_game_type is null or p_game_type not in ('ludo', 'chess') then
    raise exception 'Invalid game type' using errcode = '22023';
  end if;

  return query
  select
    'birthday:' || bp.user_id::text,
    'birthday'::text,
    p.username::text,
    p.country_code::text,
    null::text,
    now()
  from private.games_birthday_profiles bp
  join public.profiles p on p.id = bp.user_id
  where bp.opted_in = true
    and extract(month from (now() at time zone bp.time_zone)::date)::smallint = bp.birthday_month
    and extract(day from (now() at time zone bp.time_zone)::date)::smallint = bp.birthday_day
    and nullif(btrim(p.username), '') is not null

  union all

  select
    a.id::text,
    'admin'::text,
    null::text,
    null::text,
    a.message,
    coalesce(a.published_at, a.starts_at)
  from private.games_marquee_announcements a
  where a.deleted_at is null
    and a.is_active = true
    and a.game_scope in (p_game_type, 'both')
    and a.starts_at <= now()
    and (a.ends_at is null or a.ends_at > now())

  order by 6 asc, 1 asc;
end;
$$;

create or replace function public.games_marquee_admin_list(p_actor_user_id uuid)
returns table (
  id uuid,
  game_scope text,
  message text,
  is_active boolean,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz,
  updated_at timestamptz,
  published_at timestamptz,
  deleted_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_actor_user_id is null or not exists (
    select 1 from auth.users u
    where u.id = p_actor_user_id
      and false /* FAIL CLOSED: wire protected private.verification_admin_assignments main_admin/country_admin lookup before enabling. */
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  select a.id, a.game_scope, a.message, a.is_active, a.starts_at, a.ends_at,
         a.created_by, a.updated_by, a.created_at, a.updated_at, a.published_at, a.deleted_at
  from private.games_marquee_announcements a
  where a.deleted_at is null
  order by a.updated_at desc;
end;
$$;

create or replace function public.games_marquee_admin_upsert(
  p_actor_user_id uuid,
  p_announcement_id uuid,
  p_game_scope text,
  p_message text,
  p_is_active boolean,
  p_starts_at timestamptz default now(),
  p_ends_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_row private.games_marquee_announcements%rowtype;
  v_action text;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_actor_user_id is null or not exists (
    select 1 from auth.users u
    where u.id = p_actor_user_id
      and false /* FAIL CLOSED: wire protected private.verification_admin_assignments main_admin/country_admin lookup before enabling. */
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_game_scope is null or p_game_scope not in ('ludo', 'chess', 'both')
     or p_message is null
     or char_length(btrim(p_message)) not between 1 and 240
     or p_message ~ '[[:cntrl:]]'
     or p_is_active is null
     or p_starts_at is null
     or (p_ends_at is not null and p_ends_at <= p_starts_at) then
    raise exception 'Invalid marquee announcement' using errcode = '22023';
  end if;

  if p_announcement_id is null then
    insert into private.games_marquee_announcements(
      game_scope, message, is_active, starts_at, ends_at,
      created_by, updated_by, published_at
    ) values (
      p_game_scope, btrim(p_message), p_is_active, p_starts_at, p_ends_at,
      p_actor_user_id, p_actor_user_id,
      case when p_is_active then now() else null end
    )
    returning * into v_row;
    v_action := case when p_is_active then 'published' else 'created' end;
  else
    update private.games_marquee_announcements
    set game_scope = p_game_scope,
        message = btrim(p_message),
        is_active = p_is_active,
        starts_at = p_starts_at,
        ends_at = p_ends_at,
        updated_by = p_actor_user_id,
        updated_at = now(),
        published_at = case when p_is_active then coalesce(published_at, now()) else published_at end
    where id = p_announcement_id and deleted_at is null
    returning * into v_row;
    if not found then
      raise exception 'Announcement not found' using errcode = 'P0002';
    end if;
    v_action := case when p_is_active then 'updated' else 'paused' end;
  end if;

  insert into private.games_marquee_audit(announcement_id, actor_user_id, action, snapshot)
  values (v_row.id, p_actor_user_id, v_action, to_jsonb(v_row));

  return v_row.id;
end;
$$;

create or replace function public.games_marquee_admin_delete(
  p_actor_user_id uuid,
  p_announcement_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_row private.games_marquee_announcements%rowtype;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_actor_user_id is null or not exists (
    select 1 from auth.users u
    where u.id = p_actor_user_id
      and false /* FAIL CLOSED: wire protected private.verification_admin_assignments main_admin/country_admin lookup before enabling. */
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  update private.games_marquee_announcements
  set is_active = false, deleted_at = now(), updated_by = p_actor_user_id, updated_at = now()
  where id = p_announcement_id and deleted_at is null
  returning * into v_row;
  if not found then
    raise exception 'Announcement not found' using errcode = 'P0002';
  end if;

  insert into private.games_marquee_audit(announcement_id, actor_user_id, action, snapshot)
  values (v_row.id, p_actor_user_id, 'deleted', to_jsonb(v_row));
  return true;
end;
$$;

revoke all on function public.games_marquee_set_my_birthday(uuid, smallint, smallint, boolean, text) from public, anon, authenticated;
revoke all on function public.games_marquee_get_feed(text) from public, anon, authenticated;
revoke all on function public.games_marquee_admin_list(uuid) from public, anon, authenticated;
revoke all on function public.games_marquee_admin_upsert(uuid, uuid, text, text, boolean, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.games_marquee_admin_delete(uuid, uuid) from public, anon, authenticated;

grant execute on function public.games_marquee_set_my_birthday(uuid, smallint, smallint, boolean, text) to service_role;
grant execute on function public.games_marquee_get_feed(text) to service_role;
grant execute on function public.games_marquee_admin_list(uuid) to service_role;
grant execute on function public.games_marquee_admin_upsert(uuid, uuid, text, text, boolean, timestamptz, timestamptz) to service_role;
grant execute on function public.games_marquee_admin_delete(uuid, uuid) to service_role;


create or replace function public.games_marquee_get_my_birthday(p_user_id uuid)
returns table (birthday_month smallint, birthday_day smallint, opted_in boolean, time_zone text)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'User identity required' using errcode = '22023';
  end if;

  return query
  select bp.birthday_month, bp.birthday_day, bp.opted_in, bp.time_zone
  from private.games_birthday_profiles bp
  where bp.user_id = p_user_id;
end;
$$;

revoke all on function public.games_marquee_get_my_birthday(uuid) from public, anon, authenticated;
grant execute on function public.games_marquee_get_my_birthday(uuid) to service_role;
