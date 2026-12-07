-- MEEi Profile social links.
-- Apply after supabase_profile_access_privilege_hardening.sql.
-- Repository migration only. Test in a disposable Supabase project first.
-- Do NOT apply to production without explicit founder approval.

begin;

alter table public.profiles
  add column if not exists facebook_url text,
  add column if not exists instagram_url text,
  add column if not exists snapchat_url text,
  add column if not exists youtube_url text,
  add column if not exists tiktok_url text,
  add column if not exists x_url text,
  add column if not exists twitch_url text;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_facebook_url_length_check') then
    alter table public.profiles add constraint profiles_facebook_url_length_check
      check (facebook_url is null or char_length(facebook_url) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_instagram_url_length_check') then
    alter table public.profiles add constraint profiles_instagram_url_length_check
      check (instagram_url is null or char_length(instagram_url) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_snapchat_url_length_check') then
    alter table public.profiles add constraint profiles_snapchat_url_length_check
      check (snapchat_url is null or char_length(snapchat_url) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_youtube_url_length_check') then
    alter table public.profiles add constraint profiles_youtube_url_length_check
      check (youtube_url is null or char_length(youtube_url) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_tiktok_url_length_check') then
    alter table public.profiles add constraint profiles_tiktok_url_length_check
      check (tiktok_url is null or char_length(tiktok_url) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_x_url_length_check') then
    alter table public.profiles add constraint profiles_x_url_length_check
      check (x_url is null or char_length(x_url) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_twitch_url_length_check') then
    alter table public.profiles add constraint profiles_twitch_url_length_check
      check (twitch_url is null or char_length(twitch_url) <= 300);
  end if;
end;
$$;

comment on column public.profiles.facebook_url is 'Optional owner-managed Facebook profile URL.';
comment on column public.profiles.instagram_url is 'Optional owner-managed Instagram profile URL.';
comment on column public.profiles.snapchat_url is 'Optional owner-managed Snapchat profile URL.';
comment on column public.profiles.youtube_url is 'Optional owner-managed YouTube channel URL.';
comment on column public.profiles.tiktok_url is 'Optional owner-managed TikTok profile URL.';
comment on column public.profiles.x_url is 'Optional owner-managed X profile URL.';
comment on column public.profiles.twitch_url is 'Optional owner-managed Twitch channel URL.';

-- The base profile hardening migration revokes broad table UPDATE and grants
-- only explicitly approved editable columns. Grant these newly added fields
-- separately so clients can update social links without broadening other access.
grant update (facebook_url, instagram_url, snapchat_url, youtube_url, tiktok_url, x_url, twitch_url)
  on table public.profiles to authenticated;

commit;
