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
create table if not exists private.game_matchmaking_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  matching_gender text not null default 'undisclosed'
    check (matching_gender in ('male', 'female', 'undisclosed')),
  opted_in boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint game_matchmaking_gender_requires_opt_in
    check (opted_in or matching_gender = 'undisclosed')
);

-- Pairwise history prevents repeatedly assigning the same same-gender
-- opponents when alternatives exist. Ludo writes six pair rows per match;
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
  private.game_matchmaking_profiles, private.game_match_history to service_role;
grant usage, select on all sequences in schema private to service_role;
