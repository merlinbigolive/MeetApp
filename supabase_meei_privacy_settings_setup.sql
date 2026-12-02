-- MEEi account-scoped privacy preferences.
-- Stores the 12 Privacy-page preferences across devices. This is storage only:
-- feature-specific enforcement must be added to each relevant server path before
-- any control is described as fully enforced.
-- Apply after schema.sql has created public.profiles and auth.users is available.
-- Safe to re-run.

create table if not exists public.user_privacy_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hide_location boolean not null default false,
  hide_online_status boolean not null default false,
  hide_device_model boolean not null default false,
  hide_recent_active_time boolean not null default false,
  hide_realmatch boolean not null default false,
  hide_testing_gameplay boolean not null default false,
  hide_stream_time boolean not null default false,
  do_not_disturb_strangers boolean not null default false,
  collapse_stranger_messages boolean not null default false,
  reject_stranger_pk boolean not null default false,
  receive_1v1_pk_requests boolean not null default true,
  receive_official_pk_requests boolean not null default true,
  allow_live_recording boolean not null default false,
  close_profile_screenshots boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.user_privacy_settings enable row level security;
revoke all privileges on table public.user_privacy_settings from anon, authenticated;
grant all privileges on table public.user_privacy_settings to service_role;

create or replace function public.get_my_privacy_settings()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  actor uuid := auth.uid();
  settings_row public.user_privacy_settings%rowtype;
begin
  if actor is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;

  insert into public.user_privacy_settings (user_id)
  values (actor)
  on conflict (user_id) do nothing;

  select * into settings_row
  from public.user_privacy_settings
  where user_id = actor;

  return to_jsonb(settings_row) - 'user_id' - 'updated_at';
end;
$function$;

create or replace function public.update_my_privacy_settings(p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  actor uuid := auth.uid();
  settings_row public.user_privacy_settings%rowtype;
  setting_key text;
begin
  if actor is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'Privacy settings must be a JSON object.' using errcode = '22023';
  end if;

  for setting_key in select jsonb_object_keys(p_settings)
  loop
    if setting_key not in (
      'hide_location',
      'hide_online_status',
      'hide_device_model',
      'hide_recent_active_time',
      'hide_realmatch',
      'hide_testing_gameplay',
      'hide_stream_time',
      'do_not_disturb_strangers',
      'collapse_stranger_messages',
      'reject_stranger_pk',
      'receive_1v1_pk_requests',
      'receive_official_pk_requests',
      'allow_live_recording',
      'close_profile_screenshots'
    ) then
      raise exception 'Unsupported privacy setting: %', setting_key using errcode = '22023';
    end if;
    if jsonb_typeof(p_settings -> setting_key) <> 'boolean' then
      raise exception 'Privacy setting values must be booleans.' using errcode = '22023';
    end if;
  end loop;

  insert into public.user_privacy_settings (user_id)
  values (actor)
  on conflict (user_id) do nothing;

  update public.user_privacy_settings
  set
    hide_location = case when p_settings ? 'hide_location' then (p_settings ->> 'hide_location')::boolean else hide_location end,
    hide_online_status = case when p_settings ? 'hide_online_status' then (p_settings ->> 'hide_online_status')::boolean else hide_online_status end,
    hide_device_model = case when p_settings ? 'hide_device_model' then (p_settings ->> 'hide_device_model')::boolean else hide_device_model end,
    hide_recent_active_time = case when p_settings ? 'hide_recent_active_time' then (p_settings ->> 'hide_recent_active_time')::boolean else hide_recent_active_time end,
    hide_realmatch = case when p_settings ? 'hide_realmatch' then (p_settings ->> 'hide_realmatch')::boolean else hide_realmatch end,
    hide_testing_gameplay = case when p_settings ? 'hide_testing_gameplay' then (p_settings ->> 'hide_testing_gameplay')::boolean else hide_testing_gameplay end,
    hide_stream_time = case when p_settings ? 'hide_stream_time' then (p_settings ->> 'hide_stream_time')::boolean else hide_stream_time end,
    do_not_disturb_strangers = case when p_settings ? 'do_not_disturb_strangers' then (p_settings ->> 'do_not_disturb_strangers')::boolean else do_not_disturb_strangers end,
    collapse_stranger_messages = case when p_settings ? 'collapse_stranger_messages' then (p_settings ->> 'collapse_stranger_messages')::boolean else collapse_stranger_messages end,
    reject_stranger_pk = case when p_settings ? 'reject_stranger_pk' then (p_settings ->> 'reject_stranger_pk')::boolean else reject_stranger_pk end,
    receive_1v1_pk_requests = case when p_settings ? 'receive_1v1_pk_requests' then (p_settings ->> 'receive_1v1_pk_requests')::boolean else receive_1v1_pk_requests end,
    receive_official_pk_requests = case when p_settings ? 'receive_official_pk_requests' then (p_settings ->> 'receive_official_pk_requests')::boolean else receive_official_pk_requests end,
    allow_live_recording = case when p_settings ? 'allow_live_recording' then (p_settings ->> 'allow_live_recording')::boolean else allow_live_recording end,
    close_profile_screenshots = case when p_settings ? 'close_profile_screenshots' then (p_settings ->> 'close_profile_screenshots')::boolean else close_profile_screenshots end,
    updated_at = now()
  where user_id = actor
  returning * into settings_row;

  return to_jsonb(settings_row) - 'user_id' - 'updated_at';
end;
$function$;

revoke all on function public.get_my_privacy_settings() from public, anon;
revoke all on function public.update_my_privacy_settings(jsonb) from public, anon;
grant execute on function public.get_my_privacy_settings() to authenticated;
grant execute on function public.update_my_privacy_settings(jsonb) to authenticated;
