-- MEEi multiplayer games: schema draft only.
-- This file is NOT an applied migration. Review with the server-side game
-- action implementation before any production deployment.
--
-- Security model:
--   * All writes go through authenticated Edge Functions / trusted RPCs.
--   * Never accept client-supplied usernames, seat ownership, turn, dice,
--     chess legality, winner, or resulting board state as authoritative.
--   * Realtime is notification-only; clients reload canonical state.
--   * No entry fees, Diamonds, wagers, or cash rewards.
--   * Gender matching data is private, voluntary, and used only for matchmaking.

create schema if not exists private;

create table if not exists private.game_rooms (
  id uuid primary key default gen_random_uuid(),
  game_type text not null check (game_type in ('ludo', 'chess')),
  status text not null default 'waiting'
    check (status in ('waiting', 'active', 'completed', 'cancelled')),
  max_players smallint not null,
  host_user_id uuid not null references auth.users(id) on delete restrict,
  state jsonb not null default '{}'::jsonb,
  state_version bigint not null default 0 check (state_version >= 0),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  constraint game_rooms_player_count_matches_game
    check ((game_type = 'ludo' and max_players = 4)
        or (game_type = 'chess' and max_players = 2))
);

create table if not exists private.game_room_players (
  room_id uuid not null references private.game_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  seat smallint not null check (seat between 1 and 4),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id),
  unique (room_id, seat)
);

create table if not exists private.game_moves (
  id bigint generated always as identity primary key,
  room_id uuid not null references private.game_rooms(id) on delete cascade,
  move_number bigint not null check (move_number > 0),
  player_id uuid not null references auth.users(id) on delete restrict,
  action jsonb not null,
  resulting_state_version bigint not null check (resulting_state_version > 0),
  created_at timestamptz not null default now(),
  unique (room_id, move_number),
  unique (room_id, resulting_state_version)
);

create table if not exists private.game_chat_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references private.game_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);

-- Gender is not present in the current public.profiles table. Keep this
-- optional self-declared matching attribute private and separate from profile
-- display data. A user must explicitly opt in before it affects matchmaking.
create table if not exists private.game_request_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action_key text not null check (action_key in ('queue_join', 'game_action')),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0),
  primary key (user_id, action_key)
);

create table if not exists private.game_matchmaking_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  matching_gender text not null default 'undisclosed'
    check (matching_gender in ('male', 'female', 'undisclosed')),
  opted_in boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint game_matchmaking_gender_requires_opt_in
    check (opted_in or matching_gender = 'undisclosed')
);

-- Pairwise history prevents repeatedly assigning the same opponents regardless
-- of gender disclosure when alternatives exist. Ludo writes six pair rows per match;
-- Chess writes one. Retain records independently of room cleanup.
create table if not exists private.game_match_history (
  id bigint generated always as identity primary key,
  game_type text not null check (game_type in ('ludo', 'chess')),
  user_id uuid not null references auth.users(id) on delete restrict,
  opponent_user_id uuid not null references auth.users(id) on delete restrict,
  matched_at timestamptz not null default now(),
  constraint game_match_history_no_self_pair check (user_id <> opponent_user_id),
  constraint game_match_history_pair_order check (user_id < opponent_user_id),
  unique (game_type, user_id, opponent_user_id, matched_at)
);

create index if not exists game_rooms_waiting_match_idx
  on private.game_rooms (game_type, created_at)
  where status = 'waiting';

create index if not exists game_room_players_active_idx
  on private.game_room_players (user_id, room_id)
  where left_at is null;

create index if not exists game_moves_room_order_idx
  on private.game_moves (room_id, move_number);

create index if not exists game_chat_room_order_idx
  on private.game_chat_messages (room_id, created_at, id);

create index if not exists game_match_history_user_recent_idx
  on private.game_match_history (game_type, user_id, matched_at desc);

create index if not exists game_match_history_opponent_recent_idx
  on private.game_match_history (game_type, opponent_user_id, matched_at desc);

alter table private.game_rooms enable row level security;
alter table private.game_room_players enable row level security;
alter table private.game_moves enable row level security;
alter table private.game_chat_messages enable row level security;
alter table private.game_matchmaking_profiles enable row level security;
alter table private.game_match_history enable row level security;

-- Intentionally no anon/authenticated table policies. Clients must use the
-- authenticated server endpoint, which checks room membership and applies
-- game-specific validation inside a transaction. service_role is server-only.
revoke all on schema private from anon, authenticated;
grant usage on schema private to service_role;
grant all on private.game_rooms, private.game_room_players,
  private.game_moves, private.game_chat_messages,
  private.game_matchmaking_profiles, private.game_match_history,
  private.game_request_rate_limits to service_role;
grant usage, select on all sequences in schema private to service_role;


-- Waiting queue: one active ticket per user per game type. Re-queueing after
-- a completed/cancelled ticket creates a fresh row, preserving queue history.
create table if not exists private.game_matchmaking_queue (
  id uuid primary key default gen_random_uuid(),
  game_type text not null check (game_type in ('ludo', 'chess')),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'waiting'
    check (status in ('waiting', 'matched', 'cancelled')),
  queued_at timestamptz not null default now(),
  matched_room_id uuid references private.game_rooms(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint game_matchmaking_queue_match_state
    check ((status = 'matched' and matched_room_id is not null)
        or (status <> 'matched' and matched_room_id is null))
);

create unique index if not exists game_matchmaking_one_waiting_ticket_idx
  on private.game_matchmaking_queue (game_type, user_id)
  where status = 'waiting';

create index if not exists game_matchmaking_queue_order_idx
  on private.game_matchmaking_queue (game_type, queued_at, user_id)
  where status = 'waiting';

-- A user may only occupy one non-departed game seat at a time.
create unique index if not exists game_room_players_one_active_room_per_user_idx
  on private.game_room_players (user_id)
  where left_at is null;

alter table private.game_matchmaking_queue enable row level security;
grant all on private.game_matchmaking_queue to service_role;

-- All functions below are callable only by a trusted Edge Function using the
-- service-role key. They are SECURITY DEFINER only to reach private tables;
-- the Edge Function MUST verify the caller JWT and pass authData.user.id.
-- The service-role key must never be sent to a mobile client.
-- Server-side sliding-window throttling. One compact row per user/action key;
-- the advisory lock serializes concurrent increments across Edge Function instances.
create or replace function public.games_enforce_rate_limit(
  p_user_id uuid,
  p_action_key text,
  p_limit integer,
  p_window_seconds integer
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null
     or p_action_key is null
     or p_action_key not in ('queue_join', 'game_action')
     or p_limit is null or p_limit < 1 or p_limit > 1000
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'Invalid game rate limit request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':game-rate:' || p_action_key, 0));
  insert into private.game_request_rate_limits(user_id, action_key, window_started_at, request_count)
  values (p_user_id, p_action_key, v_now, 1)
  on conflict (user_id, action_key) do update
    set window_started_at = case
          when private.game_request_rate_limits.window_started_at
            <= v_now - make_interval(secs => p_window_seconds)
          then v_now else private.game_request_rate_limits.window_started_at end,
        request_count = case
          when private.game_request_rate_limits.window_started_at
            <= v_now - make_interval(secs => p_window_seconds)
          then 1 else private.game_request_rate_limits.request_count + 1 end
  returning request_count into v_count;

  if v_count > p_limit then
    raise exception 'Game request rate limit exceeded' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.games_enforce_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.games_enforce_rate_limit(uuid, text, integer, integer) to service_role;

create or replace function public.games_set_matchmaking_profile(
  p_user_id uuid,
  p_gender text,
  p_opted_in boolean
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_existing private.game_matchmaking_profiles%rowtype;
  v_is_queued_or_playing boolean;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_opted_in is null then
    raise exception 'Invalid matchmaking preference' using errcode = '22023';
  end if;
  if p_opted_in and (p_gender is null or p_gender not in ('male', 'female', 'undisclosed')) then
    raise exception 'Invalid matchmaking gender' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select * into v_existing
    from private.game_matchmaking_profiles
    where user_id = p_user_id
    for update;
  select exists (
    select 1 from private.game_matchmaking_queue
    where user_id = p_user_id and status = 'waiting'
    union all
    select 1
    from private.game_room_players rp
    join private.game_rooms r on r.id = rp.room_id
    where rp.user_id = p_user_id and rp.left_at is null and r.status in ('waiting', 'active')
  ) into v_is_queued_or_playing;
  if v_is_queued_or_playing then
    if v_existing.user_id is not null
       and v_existing.matching_gender = (case when p_opted_in then p_gender else 'undisclosed' end)
       and v_existing.opted_in = p_opted_in then
      return;
    end if;
    raise exception 'Matchmaking preference cannot change while queued or playing' using errcode = '55000';
  end if;

  insert into private.game_matchmaking_profiles(user_id, matching_gender, opted_in, updated_at)
  values (p_user_id, case when p_opted_in then p_gender else 'undisclosed' end, p_opted_in, now())
  on conflict (user_id) do update
    set matching_gender = excluded.matching_gender,
        opted_in = excluded.opted_in,
        updated_at = excluded.updated_at;
end;
$$;

create or replace function public.games_queue_join(p_user_id uuid, p_game_type text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_ticket_id uuid;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_game_type is null or p_game_type not in ('ludo', 'chess') then
    raise exception 'Invalid matchmaking request' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  perform public.games_enforce_rate_limit(p_user_id, 'queue_join', 15, 60);
  if exists (
    select 1
    from private.game_room_players rp
    join private.game_rooms r on r.id = rp.room_id
    where rp.user_id = p_user_id
      and rp.left_at is null
      and r.status in ('waiting', 'active')
  ) then
    raise exception 'Player is already in an active game' using errcode = '23505';
  end if;

  -- A player may wait in only one game queue at a time. Same-game retries
  -- remain idempotent through the partial unique index below.
  if exists (
    select 1
    from private.game_matchmaking_queue q
    where q.user_id = p_user_id
      and q.status = 'waiting'
      and q.game_type <> p_game_type
  ) then
    raise exception 'Player is already queued for another game' using errcode = '23505';
  end if;

  insert into private.game_matchmaking_queue(game_type, user_id, status, queued_at, matched_room_id, updated_at)
  values (p_game_type, p_user_id, 'waiting', now(), null, now())
  on conflict (game_type, user_id) where status = 'waiting'
  do update set updated_at = now()
  returning id into v_ticket_id;
  return v_ticket_id;
end;
$$;

create or replace function public.games_queue_leave(p_user_id uuid, p_game_type text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_updated integer;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_game_type is null or p_game_type not in ('ludo', 'chess') then
    raise exception 'Invalid matchmaking request' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  update private.game_matchmaking_queue
    set status = 'cancelled', updated_at = now()
    where game_type = p_game_type and user_id = p_user_id and status = 'waiting';
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

create or replace function public.games_matchmaking_candidates(
  p_game_type text,
  p_limit integer default 16,
  p_required_user_id uuid default null
)
returns table (
  user_id uuid,
  matching_gender text,
  opted_in boolean,
  queued_at timestamptz,
  recent_opponent_counts jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_game_type is null or p_game_type not in ('ludo', 'chess') or p_limit is null or p_limit < 4 or p_limit > 16 then
    raise exception 'Invalid candidate query' using errcode = '22023';
  end if;
  if p_required_user_id is null then
    raise exception 'Required matchmaking user is missing' using errcode = '22023';
  end if;

  return query
  select
    q.user_id,
    case when coalesce(mp.opted_in, false) then coalesce(mp.matching_gender, 'undisclosed') else 'undisclosed' end,
    coalesce(mp.opted_in, false),
    q.queued_at,
    coalesce(history.counts, '{}'::jsonb)
  from (
    -- Always include the caller's own waiting ticket, even when a busy queue
    -- contains more than p_limit older tickets. Fill remaining slots with the
    -- oldest other waiters so a new arrival cannot be starved indefinitely.
    select required.user_id, required.queued_at
    from private.game_matchmaking_queue required
    where required.game_type = p_game_type
      and required.status = 'waiting'
      and required.user_id = p_required_user_id
    union all
    select others.user_id, others.queued_at
    from (
      select queued.user_id, queued.queued_at
      from private.game_matchmaking_queue queued
      where queued.game_type = p_game_type
        and queued.status = 'waiting'
        and queued.user_id <> p_required_user_id
      order by queued.queued_at asc, queued.user_id asc
      limit (p_limit - 1)
    ) others
  ) q
  left join private.game_matchmaking_profiles mp on mp.user_id = q.user_id
  left join lateral (
    select jsonb_object_agg(recent.opponent_id::text, recent.match_count) as counts
    from (
      select
        case when h.user_id = q.user_id then h.opponent_user_id else h.user_id end as opponent_id,
        count(*)::integer as match_count
      from private.game_match_history h
      where h.game_type = p_game_type
        and (h.user_id = q.user_id or h.opponent_user_id = q.user_id)
        and h.matched_at >= now() - interval '30 days'
      group by 1
      order by max(h.matched_at) desc
      limit 50
    ) recent
  ) history on true
  order by q.queued_at asc, q.user_id asc;
end;
$$;

create or replace function public.games_create_match_from_queue(
  p_game_type text,
  p_user_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_expected_count integer;
  v_locked_count integer;
  v_room_id uuid;
  v_host_user_id uuid;
  v_lock_user_id uuid;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_game_type is null or p_game_type not in ('ludo', 'chess') or p_user_ids is null then
    raise exception 'Invalid match request' using errcode = '22023';
  end if;

  v_expected_count := case when p_game_type = 'ludo' then 4 else 2 end;
  if cardinality(p_user_ids) <> v_expected_count
     or (select count(distinct candidate.candidate_id) from unnest(p_user_ids) as candidate(candidate_id)) <> v_expected_count
     or array_position(p_user_ids, null) is not null then
    raise exception 'Incorrect or duplicate player set' using errcode = '22023';
  end if;
  v_host_user_id := p_user_ids[1];

  -- Serialize every selected user against queue join/cancel/preference changes.
  -- A stable UUID order prevents overlapping group matches from deadlocking.
  for v_lock_user_id in
    select selected.user_id
    from unnest(p_user_ids) as selected(user_id)
    order by selected.user_id
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_lock_user_id::text, 0));
  end loop;

  -- Lock every selected waiting ticket in a deterministic order. If another
  -- request has already claimed any ticket, the count check aborts the whole
  -- transaction before a room or history rows can be created.
  perform 1
  from private.game_matchmaking_queue q
  where q.game_type = p_game_type
    and q.status = 'waiting'
    and q.user_id = any(p_user_ids)
  order by q.user_id
  for update;
  get diagnostics v_locked_count = row_count;
  if v_locked_count <> v_expected_count then
    raise exception 'One or more players are no longer waiting' using errcode = '40001';
  end if;

  if exists (
    select 1
    from private.game_room_players rp
    join private.game_rooms r on r.id = rp.room_id
    where rp.user_id = any(p_user_ids)
      and rp.left_at is null
      and r.status in ('waiting', 'active')
  ) then
    raise exception 'A selected player is already in an active game' using errcode = '23505';
  end if;

  insert into private.game_rooms(game_type, status, max_players, host_user_id, state, state_version, started_at)
  values (p_game_type, 'active', v_expected_count, v_host_user_id, '{}'::jsonb, 0, now())
  returning id into v_room_id;

  insert into private.game_room_players(room_id, user_id, seat)
  select v_room_id, selected.user_id, selected.seat::smallint
  from unnest(p_user_ids) with ordinality as selected(user_id, seat);

  update private.game_matchmaking_queue
    set status = 'matched', matched_room_id = v_room_id, updated_at = now()
    where game_type = p_game_type and user_id = any(p_user_ids) and status = 'waiting';

  -- Record every unordered pair once, so repeat-opponent scoring works for
  -- both sides of the pair and for all six Ludo pairings.
  insert into private.game_match_history(game_type, user_id, opponent_user_id, matched_at)
  select p_game_type, least(a.user_id, b.user_id), greatest(a.user_id, b.user_id), now()
  from unnest(p_user_ids) with ordinality as a(user_id, seat)
  join unnest(p_user_ids) with ordinality as b(user_id, seat) on b.seat > a.seat;

  return v_room_id;
end;
$$;

revoke all on function public.games_set_matchmaking_profile(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.games_queue_join(uuid, text) from public, anon, authenticated;
revoke all on function public.games_queue_leave(uuid, text) from public, anon, authenticated;
revoke all on function public.games_matchmaking_candidates(text, integer, uuid) from public, anon, authenticated;
revoke all on function public.games_create_match_from_queue(text, uuid[]) from public, anon, authenticated;
grant execute on function public.games_set_matchmaking_profile(uuid, text, boolean) to service_role;
grant execute on function public.games_queue_join(uuid, text) to service_role;
grant execute on function public.games_queue_leave(uuid, text) to service_role;
grant execute on function public.games_matchmaking_candidates(text, integer, uuid) to service_role;
grant execute on function public.games_create_match_from_queue(text, uuid[]) to service_role;


create or replace function public.games_get_my_active_room(p_user_id uuid, p_game_type text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_room_id uuid;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_game_type is null or p_game_type not in ('ludo', 'chess') then
    raise exception 'Invalid active-room lookup' using errcode = '22023';
  end if;

  select r.id into v_room_id
  from private.game_room_players rp
  join private.game_rooms r on r.id = rp.room_id
  where rp.user_id = p_user_id
    and r.game_type = p_game_type
    and r.status in ('waiting', 'active')
    and rp.left_at is null
  order by r.created_at desc
  limit 1;
  return v_room_id;
end;
$$;

revoke all on function public.games_get_my_active_room(uuid, text) from public, anon, authenticated;
grant execute on function public.games_get_my_active_room(uuid, text) to service_role;


-- Text-only room chat. The sender username is always resolved from profiles;
-- clients cannot submit or spoof the displayed sender identity.
create or replace function public.games_send_chat_message(
  p_user_id uuid,
  p_room_id uuid,
  p_body text
)
returns table (
  message_id bigint,
  sender_username text,
  message_body text,
  sent_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_username text;
  v_message_id bigint;
  v_sent_at timestamptz;
  v_recent_count integer;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_room_id is null or p_body is null
     or char_length(btrim(p_body)) < 1 or char_length(btrim(p_body)) > 300 then
    raise exception 'Chat message must contain 1 to 300 characters' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':game-chat', 0));

  if not exists (
    select 1
    from private.game_room_players rp
    join private.game_rooms r on r.id = rp.room_id
    where rp.room_id = p_room_id
      and rp.user_id = p_user_id
      and rp.left_at is null
      and r.status = 'active'
  ) then
    raise exception 'Only active room members can send game chat' using errcode = '42501';
  end if;

  select count(*)::integer into v_recent_count
  from private.game_chat_messages m
  where m.sender_id = p_user_id
    and m.created_at >= now() - interval '10 seconds';
  if v_recent_count >= 5 then
    raise exception 'Game chat rate limit exceeded' using errcode = 'P0001';
  end if;

  select p.username into v_username
  from public.profiles p
  where p.id = p_user_id;
  v_username := coalesce(nullif(btrim(v_username), ''), 'MEEi member');

  insert into private.game_chat_messages(room_id, sender_id, body)
  values (p_room_id, p_user_id, btrim(p_body))
  returning id, created_at into v_message_id, v_sent_at;

  return query select v_message_id, v_username, btrim(p_body), v_sent_at;
end;
$$;

create or replace function public.games_list_chat_messages(
  p_user_id uuid,
  p_room_id uuid,
  p_before_id bigint default null,
  p_limit integer default 50
)
returns table (
  message_id bigint,
  sender_username text,
  message_body text,
  sent_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_room_id is null
     or p_limit is null or p_limit < 1 or p_limit > 50
     or (p_before_id is not null and p_before_id < 1) then
    raise exception 'Invalid game chat query' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from private.game_room_players rp
    join private.game_rooms r on r.id = rp.room_id
    where rp.room_id = p_room_id
      and rp.user_id = p_user_id
      and rp.left_at is null
      and r.status in ('active', 'completed')
  ) then
    raise exception 'Only room members can read game chat' using errcode = '42501';
  end if;

  return query
  select page.message_id, page.sender_username, page.message_body, page.sent_at
  from (
    select
      m.id as message_id,
      coalesce(nullif(btrim(p.username), ''), 'MEEi member') as sender_username,
      m.body as message_body,
      m.created_at as sent_at
    from private.game_chat_messages m
    left join public.profiles p on p.id = m.sender_id
    where m.room_id = p_room_id
      and (p_before_id is null or m.id < p_before_id)
    order by m.id desc
    limit p_limit
  ) page
  order by page.message_id asc;
end;
$$;

revoke all on function public.games_send_chat_message(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.games_list_chat_messages(uuid, uuid, bigint, integer) from public, anon, authenticated;
grant execute on function public.games_send_chat_message(uuid, uuid, text) to service_role;
grant execute on function public.games_list_chat_messages(uuid, uuid, bigint, integer) to service_role;


create or replace function public.games_get_my_matchmaking_profile(p_user_id uuid)
returns table (matching_gender text, opted_in boolean)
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
  select coalesce(mp.matching_gender, 'undisclosed'), coalesce(mp.opted_in, false)
  from (select p_user_id as user_id) requested
  left join private.game_matchmaking_profiles mp on mp.user_id = requested.user_id;
end;
$$;
revoke all on function public.games_get_my_matchmaking_profile(uuid) from public, anon, authenticated;
grant execute on function public.games_get_my_matchmaking_profile(uuid) to service_role;
