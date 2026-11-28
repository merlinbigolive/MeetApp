-- MEEi isolated long-form profile video foundation.
-- Apply only in a disposable/staging Supabase project after:
--   schema.sql
--   supabase_media_setup.sql
--   supabase_global_account_blocking_setup.sql
--   supabase_global_blocking_media_storage_hardening.sql (if installed)
-- This migration is NOT applied automatically by this repository change.
--
-- Uploads use a dedicated private bucket and server-issued signed upload tokens.
-- Only a trusted media-processing worker may transition rows to ready. No worker
-- is deployed by this migration.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.long_form_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  visibility text not null default 'public'
    check (visibility in ('public', 'followers', 'private')),
  status text not null default 'uploading'
    check (status in ('uploading', 'processing', 'ready', 'failed')),
  original_storage_path text not null unique,
  playback_storage_path text unique,
  thumbnail_storage_path text unique,
  mime_type text not null
    check (mime_type in ('video/mp4', 'video/quicktime', 'video/webm')),
  declared_size_bytes bigint not null check (declared_size_bytes between 1 and 209715200),
  duration_ms integer,
  width integer,
  height integer,
  failure_reason text,
  processing_started_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint long_form_videos_verified_media_check check (
    (status <> 'ready')
    or (
      duration_ms is not null
      and duration_ms between 1 and 900000
      and width is not null
      and height is not null
      and width > height
      and height <= 1080
      and width > 0
      and height > 0
      and playback_storage_path is not null
      and thumbnail_storage_path is not null
    )
  )
);

alter table public.long_form_videos
  add column if not exists processing_started_at timestamptz;

create index if not exists long_form_videos_owner_created_idx
  on public.long_form_videos (user_id, created_at desc);
create index if not exists long_form_videos_ready_owner_created_idx
  on public.long_form_videos (user_id, created_at desc)
  where status = 'ready';

alter table public.long_form_videos enable row level security;
revoke all on public.long_form_videos from public, anon, authenticated;
grant select on public.long_form_videos to authenticated;

drop policy if exists "long_form_videos_read_visible" on public.long_form_videos;
create policy "long_form_videos_read_visible" on public.long_form_videos
for select to authenticated
using (
  user_id = auth.uid()
  or (
    status = 'ready'
    and not public.is_blocked_for_current_user(user_id)
    and exists (
      select 1
      from public.profiles owner_profile
      where owner_profile.id = long_form_videos.user_id
        and (
          (
            visibility = 'public'
            and (
              owner_profile.is_private = false
              or exists (
                select 1 from public.follows f
                where f.follower_id = auth.uid()
                  and f.followed_id = long_form_videos.user_id
              )
            )
          )
          or (
            visibility = 'followers'
            and exists (
              select 1 from public.follows f
              where f.follower_id = auth.uid()
                and f.followed_id = long_form_videos.user_id
            )
          )
        )
    )
  )
);

-- No authenticated INSERT/UPDATE/DELETE policy is intentionally created.
-- The upload-intent Edge Function uses service_role after verifying the caller;
-- the future processing worker alone may set verified media metadata/status.

create table if not exists private.long_form_video_upload_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);
alter table private.long_form_video_upload_limits enable row level security;
revoke all on private.long_form_video_upload_limits from public, anon, authenticated;
grant usage on schema private to authenticated;
grant select, insert, update on private.long_form_video_upload_limits to authenticated;
drop policy if exists "long_form_upload_limit_self_read" on private.long_form_video_upload_limits;
create policy "long_form_upload_limit_self_read" on private.long_form_video_upload_limits
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "long_form_upload_limit_self_insert" on private.long_form_video_upload_limits;
create policy "long_form_upload_limit_self_insert" on private.long_form_video_upload_limits
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "long_form_upload_limit_self_update" on private.long_form_video_upload_limits;
create policy "long_form_upload_limit_self_update" on private.long_form_video_upload_limits
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create or replace function public.consume_long_form_video_upload_limit()
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, private, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  insert into private.long_form_video_upload_limits as limits
    (user_id, window_started_at, request_count)
  values (v_user_id, v_now, 1)
  on conflict (user_id) do update
    set window_started_at = case
          when limits.window_started_at <= v_now - interval '10 minutes'
          then v_now else limits.window_started_at end,
        request_count = case
          when limits.window_started_at <= v_now - interval '10 minutes'
          then 1 else limits.request_count + 1 end
  returning request_count into v_count;

  return v_count <= 3;
end;
$function$;
revoke all on function public.consume_long_form_video_upload_limit() from public, anon;
grant execute on function public.consume_long_form_video_upload_limit() to authenticated;

create table if not exists private.long_form_video_playback_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);
alter table private.long_form_video_playback_limits enable row level security;
revoke all on private.long_form_video_playback_limits from public, anon, authenticated;
grant select, insert, update on private.long_form_video_playback_limits to authenticated;
drop policy if exists "long_form_playback_limit_self_read" on private.long_form_video_playback_limits;
create policy "long_form_playback_limit_self_read" on private.long_form_video_playback_limits
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "long_form_playback_limit_self_insert" on private.long_form_video_playback_limits;
create policy "long_form_playback_limit_self_insert" on private.long_form_video_playback_limits
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "long_form_playback_limit_self_update" on private.long_form_video_playback_limits;
create policy "long_form_playback_limit_self_update" on private.long_form_video_playback_limits
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create or replace function public.consume_long_form_video_playback_limit()
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog, private, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  insert into private.long_form_video_playback_limits as limits
    (user_id, window_started_at, request_count)
  values (v_user_id, v_now, 1)
  on conflict (user_id) do update
    set window_started_at = case
          when limits.window_started_at <= v_now - interval '10 minutes'
          then v_now else limits.window_started_at end,
        request_count = case
          when limits.window_started_at <= v_now - interval '10 minutes'
          then 1 else limits.request_count + 1 end
  returning request_count into v_count;

  return v_count <= 60;
end;
$function$;
revoke all on function public.consume_long_form_video_playback_limit() from public, anon;
grant execute on function public.consume_long_form_video_playback_limit() to authenticated;

-- Private source and rendition objects: no public bucket and no direct client
-- Storage policies. Upload tokens are minted by the authenticated Edge Function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'meei-long-form-videos',
  'meei-long-form-videos',
  false,
  209715200,
  array['video/mp4', 'video/quicktime', 'video/webm']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
