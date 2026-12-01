-- MEEi 1V1 PK duration policy update.
-- Apply only after supabase_meei_live_pk_battle_core.sql is installed.
-- This is a repository migration script; it has NOT been applied to production.

begin;

alter table public.live_pk_battles
  drop constraint if exists live_pk_battles_duration_minutes_check;

alter table public.live_pk_battles
  add constraint live_pk_battles_duration_minutes_check
  check (duration_minutes in (3, 5, 10, 15)) not valid;

alter table public.live_pk_battles
  validate constraint live_pk_battles_duration_minutes_check;

create or replace function public.create_live_pk_invite_server(
  actor_id uuid,
  target_opponent_session_id uuid,
  selected_duration_minutes integer
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  actor uuid := actor_id;
  own_session public.live_sessions%rowtype;
  opponent_session public.live_sessions%rowtype;
  battle_id uuid;
begin
  if actor is null then raise exception 'Sign in required.'; end if;
  if selected_duration_minutes not in (3, 5, 10, 15) then
    raise exception 'Choose 3, 5, 10 or 15 minutes.';
  end if;

  select * into own_session
  from public.live_sessions
  where user_id = actor
    and status = 'live'
    and last_heartbeat_at > now() - interval '90 seconds'
  order by started_at desc nulls last
  limit 1;

  if own_session.id is null then
    raise exception 'You must be Live to invite an opponent.';
  end if;

  perform 1
  from public.live_sessions
  where id in (own_session.id, target_opponent_session_id)
  order by id
  for update;

  select * into opponent_session
  from public.live_sessions
  where id = target_opponent_session_id
    and status = 'live'
    and last_heartbeat_at > now() - interval '90 seconds';

  if opponent_session.id is null then
    raise exception 'This creator is no longer Live.';
  end if;
  if opponent_session.user_id = actor then
    raise exception 'You cannot PK with yourself.';
  end if;

  update public.live_pk_battles
  set status = case
        when status = 'invited' and invite_expires_at <= now() then 'expired'
        when status = 'active' and ends_at <= now() then 'ended'
        else status
      end,
      ended_at = case
        when (status = 'invited' and invite_expires_at <= now())
          or (status = 'active' and ends_at <= now()) then now()
        else ended_at
      end
  where status in ('invited', 'active')
    and (
      session_a_id in (own_session.id, opponent_session.id)
      or session_b_id in (own_session.id, opponent_session.id)
    );

  if exists (
    select 1
    from public.live_pk_battles
    where status in ('invited', 'active')
      and (
        session_a_id in (own_session.id, opponent_session.id)
        or session_b_id in (own_session.id, opponent_session.id)
      )
  ) then
    raise exception 'One of these creators is already in a PK or has a pending invite.';
  end if;

  if own_session.id < opponent_session.id then
    insert into public.live_pk_battles (
      session_a_id, session_b_id, creator_a_id, creator_b_id, invited_by, duration_minutes
    )
    values (
      own_session.id, opponent_session.id, own_session.user_id,
      opponent_session.user_id, actor, selected_duration_minutes
    )
    returning id into battle_id;
  else
    insert into public.live_pk_battles (
      session_a_id, session_b_id, creator_a_id, creator_b_id, invited_by, duration_minutes
    )
    values (
      opponent_session.id, own_session.id, opponent_session.user_id,
      own_session.user_id, actor, selected_duration_minutes
    )
    returning id into battle_id;
  end if;

  return battle_id;
end;
$function$;

revoke all on function public.create_live_pk_invite_server(uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.create_live_pk_invite_server(uuid, uuid, integer)
  to service_role;

commit;
