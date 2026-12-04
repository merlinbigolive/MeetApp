-- MEEi runtime game RPC draft. Review only; do not apply to production.
-- Depends on supabase_games_multiplayer_draft.sql.
-- Edge Functions must verify the user's JWT and derive p_user_id from auth.getUser().
-- Only the service role may execute these functions.

create or replace function public.games_initialize_room(p_user_id uuid, p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_room private.game_rooms%rowtype;
  v_players jsonb;
  v_state jsonb;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_room_id is null then
    raise exception 'Invalid room request' using errcode = '22023';
  end if;

  select r.* into v_room
  from private.game_rooms r
  where r.id = p_room_id
  for update;
  if not found then raise exception 'Game room not found' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from private.game_room_players rp
    where rp.room_id = p_room_id and rp.user_id = p_user_id and rp.left_at is null
  ) then raise exception 'Only room members can access this game' using errcode = '42501'; end if;

  select jsonb_agg(
    jsonb_build_object(
      'userId', rp.user_id,
      'username', coalesce(nullif(btrim(p.username), ''), 'MEEi member'),
      'seat', rp.seat,
      'color', case rp.seat when 1 then 'red' when 2 then 'yellow' when 3 then 'green' else 'blue' end
    ) order by rp.seat
  ) into v_players
  from private.game_room_players rp
  left join public.profiles p on p.id = rp.user_id
  where rp.room_id = p_room_id and rp.left_at is null;

  if jsonb_typeof(v_room.state) = 'object' and v_room.state <> '{}'::jsonb then
    return jsonb_build_object('room_id', v_room.id, 'game_type', v_room.game_type,
      'status', v_room.status, 'state_version', v_room.state_version, 'state', v_room.state);
  end if;

  if v_room.status <> 'active' or jsonb_array_length(coalesce(v_players, '[]'::jsonb)) <> v_room.max_players then
    raise exception 'Game room is not ready' using errcode = '55000';
  end if;

  if v_room.game_type = 'ludo' then
    v_state := jsonb_build_object(
      'game', 'ludo', 'status', 'active', 'turn', 0, 'dice', null,
      'consecutiveSixes', 0, 'winnerUserId', null,
      'players', (select jsonb_agg(
        player.value || jsonb_build_object('tokens', jsonb_build_array(-1, -1, -1, -1))
        order by (player.value->>'seat')::integer
      ) from jsonb_array_elements(v_players) as player(value))
    );
  else
    v_state := jsonb_build_object(
      'game', 'chess', 'status', 'active',
      'fen', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      'turn', 'w', 'winnerUserId', null, 'draw', false,
      'players', jsonb_build_array(
        (v_players->0) || jsonb_build_object('color', 'white'),
        (v_players->1) || jsonb_build_object('color', 'black')
      )
    );
  end if;

  update private.game_rooms
  set state = v_state, state_version = state_version + 1
  where id = p_room_id
  returning * into v_room;

  return jsonb_build_object('room_id', v_room.id, 'game_type', v_room.game_type,
    'status', v_room.status, 'state_version', v_room.state_version, 'state', v_room.state);
end;
$$;

create or replace function public.games_get_room_snapshot(p_user_id uuid, p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_room private.game_rooms%rowtype;
  v_players jsonb;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_room_id is null then
    raise exception 'Invalid room request' using errcode = '22023';
  end if;
  select r.* into v_room from private.game_rooms r where r.id = p_room_id;
  if not found then raise exception 'Game room not found' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from private.game_room_players rp
    where rp.room_id = p_room_id and rp.user_id = p_user_id and rp.left_at is null
  ) then raise exception 'Only room members can access this game' using errcode = '42501'; end if;

  select jsonb_agg(jsonb_build_object(
    'userId', rp.user_id, 'username', coalesce(nullif(btrim(p.username), ''), 'MEEi member'),
    'seat', rp.seat, 'color', case rp.seat when 1 then 'red' when 2 then 'yellow' when 3 then 'green' else 'blue' end
  ) order by rp.seat) into v_players
  from private.game_room_players rp
  left join public.profiles p on p.id = rp.user_id
  where rp.room_id = p_room_id and rp.left_at is null;

  return jsonb_build_object('room_id', v_room.id, 'game_type', v_room.game_type,
    'status', v_room.status, 'state_version', v_room.state_version,
    'state', v_room.state, 'players', coalesce(v_players, '[]'::jsonb));
end;
$$;

create or replace function public.games_apply_action(
  p_user_id uuid,
  p_room_id uuid,
  p_expected_version bigint,
  p_action jsonb,
  p_next_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_room private.game_rooms%rowtype;
  v_move_number bigint;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_user_id is null or p_room_id is null or p_expected_version is null
     or p_action is null or jsonb_typeof(p_action) <> 'object'
     or p_next_state is null or jsonb_typeof(p_next_state) <> 'object' then
    raise exception 'Invalid game action' using errcode = '22023';
  end if;

  select r.* into v_room from private.game_rooms r where r.id = p_room_id for update;
  if not found then raise exception 'Game room not found' using errcode = 'P0002'; end if;
  if not exists (
    select 1 from private.game_room_players rp
    where rp.room_id = p_room_id and rp.user_id = p_user_id and rp.left_at is null
  ) then raise exception 'Only room members can act in this game' using errcode = '42501'; end if;
  if v_room.status <> 'active' then raise exception 'Game is not active' using errcode = '55000'; end if;
  if v_room.state_version <> p_expected_version then
    raise exception 'Game state changed; refresh and retry' using errcode = '40001';
  end if;
  if p_next_state->>'game' is distinct from v_room.game_type then
    raise exception 'Game state type mismatch' using errcode = '22023';
  end if;

  perform public.games_enforce_rate_limit(p_user_id, 'game_action', 30, 10);

  v_move_number := v_room.state_version + 1;
  update private.game_rooms
  set state = p_next_state,
      state_version = v_move_number,
      status = case when p_next_state->>'status' = 'completed' then 'completed' else 'active' end,
      finished_at = case when p_next_state->>'status' = 'completed' then now() else null end
  where id = p_room_id;

  insert into private.game_moves(room_id, move_number, player_id, action, resulting_state_version)
  values (p_room_id, v_move_number, p_user_id, p_action, v_move_number);

  return jsonb_build_object('room_id', p_room_id, 'state_version', v_move_number,
    'state', p_next_state, 'status', case when p_next_state->>'status' = 'completed' then 'completed' else 'active' end);
end;
$$;

revoke all on function public.games_initialize_room(uuid, uuid) from public, anon, authenticated;
revoke all on function public.games_get_room_snapshot(uuid, uuid) from public, anon, authenticated;
revoke all on function public.games_apply_action(uuid, uuid, bigint, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.games_initialize_room(uuid, uuid) to service_role;
grant execute on function public.games_get_room_snapshot(uuid, uuid) to service_role;
grant execute on function public.games_apply_action(uuid, uuid, bigint, jsonb, jsonb) to service_role;


-- SECURITY DEFINER helper lets the Realtime policy check membership without
-- granting authenticated clients direct access to private game tables.
create or replace function public.is_games_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, private
as $$
  select p_room_id is not null and exists (
    select 1 from private.game_room_players rp
    where rp.room_id = p_room_id and rp.user_id = auth.uid() and rp.left_at is null
  );
$$;
revoke all on function public.is_games_room_member(uuid) from public, anon;
grant execute on function public.is_games_room_member(uuid) to authenticated;

-- Private Realtime broadcast receive policy. Clients can receive only
-- notification events for rooms where their authenticated user is an active member.
drop policy if exists "MEEi game members can receive game updates" on realtime.messages;
create policy "MEEi game members can receive game updates"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and realtime.topic() like 'game-room:%'
  and public.is_games_room_member(
    case
      when split_part(realtime.topic(), ':', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      then split_part(realtime.topic(), ':', 2)::uuid
      else null
    end
  )
);
