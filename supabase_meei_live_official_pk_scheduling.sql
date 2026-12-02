-- MEEi Official PK scheduled requests and server-authoritative start.
-- Repository-only migration. Do NOT apply to production without explicit approval.
-- Dependencies: schema.sql, Live PK core, 1V1 duration update, privacy settings setup,
-- and supabase_meei_live_pk_request_preferences.sql.

alter table public.live_pk_battles
  add column if not exists pk_type text not null default 'one_v_one',
  add column if not exists official_request_id uuid;

do $duration_constraint$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.live_pk_battles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%duration_minutes%'
  loop
    execute format('alter table public.live_pk_battles drop constraint %I', c.conname);
  end loop;
end;
$duration_constraint$;

alter table public.live_pk_battles
  add constraint live_pk_battles_duration_minutes_check
    check (duration_minutes in (3, 5, 10, 15, 30));

do $pk_type_constraint$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.live_pk_battles'::regclass
      and conname='live_pk_battles_pk_type_check'
  ) then
    alter table public.live_pk_battles
      add constraint live_pk_battles_pk_type_check
      check (pk_type in ('one_v_one', 'official'));
  end if;
end;
$pk_type_constraint$;

create table if not exists public.live_official_pk_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id) on delete restrict,
  sender_session_id uuid not null references public.live_sessions(id) on delete restrict,
  recipient_session_id uuid not null references public.live_sessions(id) on delete restrict,
  scheduled_at timestamptz not null,
  sender_timezone text not null,
  duration_minutes integer not null check (duration_minutes in (5, 10, 15, 30)),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'unavailable', 'started', 'completed', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  battle_id uuid unique references public.live_pk_battles(id) on delete restrict,
  check (sender_id <> recipient_id),
  check (sender_session_id <> recipient_session_id)
);

do $official_fk$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.live_pk_battles'::regclass
      and conname='live_pk_battles_official_request_fk'
  ) then
    alter table public.live_pk_battles
      add constraint live_pk_battles_official_request_fk
      foreign key (official_request_id)
      references public.live_official_pk_requests(id)
      on delete restrict;
  end if;
end;
$official_fk$;

do $pk_type_link_constraint$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.live_pk_battles'::regclass
      and conname='live_pk_battles_pk_type_link_check'
  ) then
    alter table public.live_pk_battles
      add constraint live_pk_battles_pk_type_link_check
      check (
        (pk_type='one_v_one' and official_request_id is null)
        or (pk_type='official' and official_request_id is not null)
      );
  end if;
end;
$pk_type_link_constraint$;

create unique index if not exists live_pk_battles_official_request_unique
  on public.live_pk_battles(official_request_id)
  where official_request_id is not null;

create index if not exists live_official_pk_requests_recipient_inbox
  on public.live_official_pk_requests(recipient_id, status, scheduled_at);
create index if not exists live_official_pk_requests_sender_history
  on public.live_official_pk_requests(sender_id, created_at desc);

alter table public.live_official_pk_requests enable row level security;
revoke all privileges on table public.live_official_pk_requests from public, anon, authenticated;
grant all privileges on table public.live_official_pk_requests to service_role;

create or replace function public.create_live_official_pk_request_server(
  actor_id uuid,
  target_session_id uuid,
  selected_local_time timestamp without time zone,
  selected_sender_timezone text,
  selected_duration_minutes integer
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  actor uuid := actor_id;
  own_session public.live_sessions%rowtype;
  target_session public.live_sessions%rowtype;
  created_request_id uuid;
  canonical_scheduled_at timestamptz;
begin
  if actor is null then raise exception 'Sign in required.' using errcode='42501'; end if;
  if selected_duration_minutes not in (5,10,15,30) then
    raise exception 'Official PK duration must be 5, 10, 15 or 30 minutes.' using errcode='22023';
  end if;
  if selected_local_time is null then
    raise exception 'Choose a valid Official PK date and time.' using errcode='22023';
  end if;
  if selected_sender_timezone is null or not exists (
    select 1 from pg_timezone_names where name=selected_sender_timezone
  ) then
    raise exception 'Choose a valid sender time zone.' using errcode='22023';
  end if;
  canonical_scheduled_at := selected_local_time at time zone selected_sender_timezone;
  if canonical_scheduled_at at time zone selected_sender_timezone <> selected_local_time then
    raise exception 'This local time does not exist in the selected time zone because of a daylight-saving transition.' using errcode='22023';
  end if;
  if canonical_scheduled_at <= now() then
    raise exception 'Choose a future Official PK date and time.' using errcode='22023';
  end if;

  select * into own_session
  from public.live_sessions
  where user_id=actor and status='live'
    and last_heartbeat_at>now()-interval '90 seconds'
  order by started_at desc nulls last limit 1;
  if own_session.id is null then raise exception 'You must be Live to send an Official PK request.'; end if;

  perform 1 from public.live_sessions
  where id in (own_session.id,target_session_id)
  order by id for update;

  select * into target_session
  from public.live_sessions
  where id=target_session_id and status='live'
    and last_heartbeat_at>now()-interval '90 seconds';
  if target_session.id is null then raise exception 'Selected host is no longer Live.'; end if;
  if target_session.user_id=actor then raise exception 'You cannot send an Official PK request to yourself.'; end if;

  if exists (
    select 1 from public.user_privacy_settings
    where user_id=target_session.user_id and receive_official_pk_requests=false
  ) then
    raise exception 'This creator is not receiving Official PK requests.' using errcode='42501';
  end if;

  if exists (
    select 1 from public.user_blocks
    where (blocker_id=actor and blocked_id=target_session.user_id)
       or (blocker_id=target_session.user_id and blocked_id=actor)
  ) then
    raise exception 'You cannot send an Official PK request to this creator.' using errcode='42501';
  end if;

  if exists (
    select 1 from public.live_pk_session_locks
    where session_id in (own_session.id,target_session.id)
  ) then
    raise exception 'One of these creators is already in a PK or has a pending PK invitation.';
  end if;

  if exists (
    select 1 from public.live_official_pk_requests r
    where r.status in ('pending','accepted')
      and (r.sender_id in (actor,target_session.user_id)
        or r.recipient_id in (actor,target_session.user_id))
      and r.scheduled_at < canonical_scheduled_at + make_interval(mins=>selected_duration_minutes)
      and r.scheduled_at + make_interval(mins=>r.duration_minutes) > canonical_scheduled_at
  ) then
    raise exception 'One of these creators already has an overlapping Official PK request.';
  end if;

  insert into public.live_official_pk_requests(
    sender_id,recipient_id,sender_session_id,recipient_session_id,
    scheduled_at,sender_timezone,duration_minutes
  ) values (
    actor,target_session.user_id,own_session.id,target_session.id,
    canonical_scheduled_at,selected_sender_timezone,selected_duration_minutes
  ) returning id into created_request_id;

  return created_request_id;
end;
$function$;

create or replace function public.list_my_live_official_pk_requests()
returns table(
  request_id uuid, sender_id uuid, recipient_id uuid,
  sender_session_id uuid, recipient_session_id uuid,
  scheduled_at timestamptz, sender_timezone text, duration_minutes integer,
  status text, created_at timestamptz, responded_at timestamptz, battle_id uuid
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select r.id,r.sender_id,r.recipient_id,r.sender_session_id,r.recipient_session_id,
    r.scheduled_at,r.sender_timezone,r.duration_minutes,r.status,r.created_at,r.responded_at,r.battle_id
  from public.live_official_pk_requests r
  where auth.uid() in (r.sender_id,r.recipient_id)
  order by r.scheduled_at asc, r.created_at desc
  limit 100;
$function$;

create or replace function public.respond_live_official_pk_request_server(
  actor_id uuid,
  target_request_id uuid,
  accept_request boolean
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  actor uuid := actor_id;
  req public.live_official_pk_requests%rowtype;
  live_count integer;
begin
  if actor is null then raise exception 'Sign in required.' using errcode='42501'; end if;
  select * into req from public.live_official_pk_requests
  where id=target_request_id for update;
  if req.id is null or req.status<>'pending' or req.recipient_id<>actor then
    raise exception 'Only the selected recipient can respond to a pending Official PK request.' using errcode='42501';
  end if;
  if req.scheduled_at<=now() then
    update public.live_official_pk_requests set status='unavailable',responded_at=now() where id=req.id;
    return false;
  end if;
  if accept_request then
    if exists (
      select 1 from public.user_blocks
      where (blocker_id=req.sender_id and blocked_id=req.recipient_id)
         or (blocker_id=req.recipient_id and blocked_id=req.sender_id)
    ) then
      raise exception 'This Official PK request can no longer be accepted because one creator has blocked the other.' using errcode='42501';
    end if;
    if exists (
      select 1 from public.user_privacy_settings
      where user_id=actor and receive_official_pk_requests=false
    ) then
      raise exception 'Turn on Official PK requests to accept this invitation.' using errcode='42501';
    end if;
    select count(*) into live_count from public.live_sessions
    where id in (req.sender_session_id,req.recipient_session_id)
      and status='live' and last_heartbeat_at>now()-interval '90 seconds';
    if live_count<>2 then
      update public.live_official_pk_requests set status='unavailable',responded_at=now() where id=req.id;
      return false;
    end if;
  end if;

  update public.live_official_pk_requests
  set status=case when accept_request then 'accepted' else 'rejected' end,
      responded_at=now()
  where id=req.id;
  return true;
end;
$function$;

create or replace function public.start_live_official_pk_server(
  actor_id uuid,
  target_request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  actor uuid := actor_id;
  req public.live_official_pk_requests%rowtype;
  sender_session public.live_sessions%rowtype;
  recipient_session public.live_sessions%rowtype;
  created_battle_id uuid;
begin
  if actor is null then raise exception 'Sign in required.' using errcode='42501'; end if;
  select * into req from public.live_official_pk_requests
  where id=target_request_id for update;
  if req.id is null or req.status<>'accepted'
     or actor not in (req.sender_id,req.recipient_id) then
    raise exception 'This Official PK is not accepted or is not available to your account.' using errcode='42501';
  end if;
  if req.scheduled_at>now() then
    raise exception 'The scheduled Official PK time has not arrived yet.';
  end if;

  perform 1 from public.live_sessions
  where id in (req.sender_session_id,req.recipient_session_id)
  order by id for update;

  select * into sender_session from public.live_sessions
  where id=req.sender_session_id and user_id=req.sender_id
    and status='live' and last_heartbeat_at>now()-interval '90 seconds';
  select * into recipient_session from public.live_sessions
  where id=req.recipient_session_id and user_id=req.recipient_id
    and status='live' and last_heartbeat_at>now()-interval '90 seconds';
  if sender_session.id is null or recipient_session.id is null then
    update public.live_official_pk_requests set status='unavailable',ended_at=now() where id=req.id;
    return null;
  end if;

  if exists (
    select 1 from public.live_pk_session_locks
    where session_id in (sender_session.id,recipient_session.id)
  ) then
    update public.live_official_pk_requests set status='unavailable',ended_at=now() where id=req.id;
    return null;
  end if;

  insert into public.live_pk_battles(
    session_a_id,session_b_id,creator_a_id,creator_b_id,invited_by,
    duration_minutes,status,invite_expires_at,started_at,ends_at,
    pk_type,official_request_id
  ) values (
    sender_session.id,recipient_session.id,req.sender_id,req.recipient_id,req.sender_id,
    req.duration_minutes,'active',now(),now(),
    now()+make_interval(mins=>req.duration_minutes),'official',req.id
  ) returning id into created_battle_id;

  update public.live_official_pk_requests
  set status='started',started_at=now(),battle_id=created_battle_id
  where id=req.id;

  return created_battle_id;
end;
$function$;

create or replace function public.mark_official_pk_unavailable_when_live_ends()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if old.status is distinct from new.status and new.status='ended' then
    update public.live_official_pk_requests
    set status='unavailable',ended_at=coalesce(ended_at,now())
    where status in ('pending','accepted')
      and (sender_session_id=new.id or recipient_session_id=new.id);
  end if;
  return new;
end;
$function$;

drop trigger if exists mark_official_pk_unavailable_when_live_ends on public.live_sessions;
create trigger mark_official_pk_unavailable_when_live_ends
after update of status on public.live_sessions
for each row execute function public.mark_official_pk_unavailable_when_live_ends();

create or replace function public.sync_official_pk_request_after_battle()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
begin
  if old.status is distinct from new.status
     and new.status in ('ended','expired','cancelled')
     and new.official_request_id is not null then
    update public.live_official_pk_requests
    set status='completed',ended_at=coalesce(ended_at,now())
    where id=new.official_request_id and status='started';
  end if;
  return new;
end;
$function$;

drop trigger if exists sync_official_pk_request_after_battle on public.live_pk_battles;
create trigger sync_official_pk_request_after_battle
after update of status on public.live_pk_battles
for each row execute function public.sync_official_pk_request_after_battle();

revoke all on function public.create_live_official_pk_request_server(uuid,uuid,timestamp without time zone,text,integer) from public,anon,authenticated;
revoke all on function public.respond_live_official_pk_request_server(uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function public.start_live_official_pk_server(uuid,uuid) from public,anon,authenticated;
grant execute on function public.create_live_official_pk_request_server(uuid,uuid,timestamp without time zone,text,integer) to service_role;
grant execute on function public.respond_live_official_pk_request_server(uuid,uuid,boolean) to service_role;
grant execute on function public.start_live_official_pk_server(uuid,uuid) to service_role;

revoke all on function public.list_my_live_official_pk_requests() from public,anon;
grant execute on function public.list_my_live_official_pk_requests() to authenticated;

comment on table public.live_official_pk_requests is
  'Server-authoritative scheduled Official PK requests; client writes are denied.';
