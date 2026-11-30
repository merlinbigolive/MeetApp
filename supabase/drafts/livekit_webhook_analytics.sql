-- MEEi LiveKit webhook and verified viewer-presence foundation.
-- REVIEW ONLY: do not run this file in production until explicitly approved.
-- Apply only after reviewing the complete migration plan and testing on a disposable DB.

create table if not exists public.livekit_webhook_events (
  event_id uuid primary key,
  event_name text not null,
  room_name text not null,
  participant_identity uuid,
  participant_sid text,
  event_created_at timestamptz not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint livekit_webhook_event_name_check check (
    event_name in (
      'participant_joined',
      'participant_left',
      'participant_connection_aborted',
      'room_finished'
    )
  ),
  constraint livekit_webhook_room_name_check check (
    char_length(room_name) between 1 and 255
  ),
  constraint livekit_webhook_participant_pair_check check (
    (participant_identity is null and participant_sid is null)
    or (participant_identity is not null and participant_sid is not null
        and char_length(participant_sid) between 1 and 128)
  )
);

create index if not exists livekit_webhook_events_pending_room_idx
  on public.livekit_webhook_events(room_name, event_created_at, received_at)
  where processed_at is null;

create table if not exists public.live_participant_presence (
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  participant_sid text not null,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null,
  left_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (session_id, participant_sid),
  constraint live_presence_sid_check check (char_length(participant_sid) between 1 and 128),
  constraint live_presence_interval_check check (left_at is null or left_at >= joined_at)
);

create index if not exists live_participant_presence_viewer_time_idx
  on public.live_participant_presence(viewer_id, joined_at desc);

create index if not exists live_participant_presence_session_open_idx
  on public.live_participant_presence(session_id, joined_at)
  where left_at is null;

alter table public.livekit_webhook_events enable row level security;
alter table public.live_participant_presence enable row level security;

revoke all on public.livekit_webhook_events from public, anon, authenticated;
revoke all on public.live_participant_presence from public, anon, authenticated;
grant all on public.livekit_webhook_events to service_role;
grant all on public.live_participant_presence to service_role;

create or replace function public.ingest_livekit_webhook_event(
  p_event_id uuid,
  p_event_name text,
  p_room_name text,
  p_participant_identity uuid,
  p_participant_sid text,
  p_event_created_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_session_id uuid;
  v_creator_id uuid;
  v_inserted integer;
  v_event record;
  v_processed integer := 0;
begin
  if p_event_name not in (
    'participant_joined',
    'participant_left',
    'participant_connection_aborted',
    'room_finished'
  ) then
    raise exception 'Unsupported LiveKit event';
  end if;
  if p_room_name is null or char_length(p_room_name) not between 1 and 255
     or p_event_created_at is null then
    raise exception 'Invalid LiveKit event metadata';
  end if;
  if p_event_name <> 'room_finished'
     and (p_participant_identity is null or p_participant_sid is null
          or char_length(p_participant_sid) not between 1 and 128) then
    raise exception 'Participant metadata is required';
  end if;

  insert into public.livekit_webhook_events (
    event_id, event_name, room_name, participant_identity, participant_sid, event_created_at
  ) values (
    p_event_id, p_event_name, p_room_name, p_participant_identity, p_participant_sid, p_event_created_at
  )
  on conflict (event_id) do nothing;

  get diagnostics v_inserted = row_count;

  select ls.id, ls.user_id
    into v_session_id, v_creator_id
  from public.live_sessions ls
  where ls.provider_room_name = p_room_name
  order by ls.created_at desc
  limit 1;

  -- Signed events received before the app activates its live_sessions row stay
  -- pending. The next event for this room replays all pending events in order.
  if v_session_id is null then
    return jsonb_build_object('duplicate', v_inserted = 0, 'correlated', false);
  end if;

  for v_event in
    select *
    from public.livekit_webhook_events
    where room_name = p_room_name
      and processed_at is null
    order by event_created_at, received_at, event_id
    for update
  loop
    if v_event.event_name = 'room_finished' then
      update public.live_participant_presence
         set left_at = greatest(joined_at, v_event.event_created_at)
       where session_id = v_session_id and left_at is null;
    elsif v_event.participant_identity is not null
          and v_event.participant_identity <> v_creator_id
          and exists (
            select 1 from public.profiles p
            where p.id = v_event.participant_identity
          ) then
      if v_event.event_name = 'participant_joined' then
        insert into public.live_participant_presence (
          session_id, participant_sid, viewer_id, joined_at
        ) values (
          v_session_id, v_event.participant_sid,
          v_event.participant_identity, v_event.event_created_at
        )
        on conflict (session_id, participant_sid) do update
          set joined_at = least(
            public.live_participant_presence.joined_at,
            excluded.joined_at
          );
      else
        -- A leave/aborted event without a matching join is zero-duration,
        -- avoiding fabricated watch time.
        insert into public.live_participant_presence (
          session_id, participant_sid, viewer_id, joined_at, left_at
        ) values (
          v_session_id, v_event.participant_sid,
          v_event.participant_identity, v_event.event_created_at,
          v_event.event_created_at
        )
        on conflict (session_id, participant_sid) do update
          set left_at = greatest(
            public.live_participant_presence.joined_at,
            coalesce(
              public.live_participant_presence.left_at,
              excluded.left_at
            )
          );
      end if;
    end if;

    update public.livekit_webhook_events
       set processed_at = now()
     where event_id = v_event.event_id;
    v_processed := v_processed + 1;
  end loop;

  return jsonb_build_object(
    'duplicate', v_inserted = 0,
    'correlated', true,
    'processed_events', v_processed
  );
end;
$$;

revoke all on function public.ingest_livekit_webhook_event(
  uuid, text, text, uuid, text, timestamptz
) from public, anon, authenticated;
grant execute on function public.ingest_livekit_webhook_event(
  uuid, text, text, uuid, text, timestamptz
) to service_role;

comment on table public.livekit_webhook_events is
  'Signed LiveKit event IDs retained for idempotent server-side ingestion; client roles have no access.';
comment on table public.live_participant_presence is
  'Verified participant connection intervals derived from signed LiveKit webhooks; excludes creator and non-account identities.';
