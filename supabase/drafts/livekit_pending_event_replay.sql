-- MEEi LiveKit pending-event replay trigger.
-- REVIEW ONLY: apply only after supabase_meei_livekit_room_setup.sql and
-- supabase/drafts/livekit_webhook_analytics.sql have been reviewed and approved.
-- This closes the race where a signed webhook arrives before live_sessions exists.
-- The trigger runs in the same transaction as trusted live_sessions insertion.

create or replace function public.replay_pending_livekit_events_for_session()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_event record;
  v_processed integer := 0;
begin
  if new.provider_room_name is null or btrim(new.provider_room_name) = '' then
    return new;
  end if;

  for v_event in
    select *
    from public.livekit_webhook_events
    where room_name = new.provider_room_name
      and processed_at is null
    order by event_created_at, received_at, event_id
    for update
  loop
    if v_event.event_name = 'room_finished' then
      update public.live_participant_presence
         set left_at = greatest(joined_at, v_event.event_created_at)
       where session_id = new.id
         and left_at is null;
    elsif v_event.event_name in ('participant_left', 'participant_connection_aborted')
          and v_event.participant_identity is not null
          and v_event.participant_identity <> new.user_id
          and exists (
            select 1
            from public.profiles p
            where p.id = v_event.participant_identity
          ) then
      if v_event.event_name = 'participant_joined' then
        insert into public.live_participant_presence (
          session_id, participant_sid, viewer_id, joined_at
        ) values (
          new.id,
          v_event.participant_sid,
          v_event.participant_identity,
          v_event.event_created_at
        )
        on conflict (session_id, participant_sid) do update
          set joined_at = least(
            public.live_participant_presence.joined_at,
            excluded.joined_at
          );
      else
        -- A leave/aborted event without a join is recorded as zero watch-time.
        insert into public.live_participant_presence (
          session_id, participant_sid, viewer_id, joined_at, left_at
        ) values (
          new.id,
          v_event.participant_sid,
          v_event.participant_identity,
          v_event.event_created_at,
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

  if v_processed > 0 then
    raise log 'Replayed % pending LiveKit webhook events for session %',
      v_processed, new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.replay_pending_livekit_events_for_session()
  from public, anon, authenticated;

drop trigger if exists live_sessions_replay_pending_livekit_events
  on public.live_sessions;

create trigger live_sessions_replay_pending_livekit_events
after insert or update of provider_room_name
on public.live_sessions
for each row
execute function public.replay_pending_livekit_events_for_session();

comment on function public.replay_pending_livekit_events_for_session() is
  'Replays signed LiveKit webhook events received before their trusted live_sessions row existed. Runs as the trusted row writer.';
