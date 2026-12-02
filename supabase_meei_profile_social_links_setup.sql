-- Optional public social links for MEEi profiles.
-- Source-only migration: review and validate in disposable/staging Supabase first.
-- Existing profile RLS policies remain the ownership/privacy boundary.

alter table public.profiles
  add column if not exists facebook_url text,
  add column if not exists instagram_url text,
  add column if not exists snapchat_url text,
  add column if not exists youtube_url text,
  add column if not exists x_url text;

alter table public.profiles
  drop constraint if exists profiles_facebook_url_http_check,
  add constraint profiles_facebook_url_http_check
    check (facebook_url is null or (char_length(facebook_url) <= 2048 and facebook_url ~* '^https?://[^[:space:]]+$')),
  drop constraint if exists profiles_instagram_url_http_check,
  add constraint profiles_instagram_url_http_check
    check (instagram_url is null or (char_length(instagram_url) <= 2048 and instagram_url ~* '^https?://[^[:space:]]+$')),
  drop constraint if exists profiles_snapchat_url_http_check,
  add constraint profiles_snapchat_url_http_check
    check (snapchat_url is null or (char_length(snapchat_url) <= 2048 and snapchat_url ~* '^https?://[^[:space:]]+$')),
  drop constraint if exists profiles_youtube_url_http_check,
  add constraint profiles_youtube_url_http_check
    check (youtube_url is null or (char_length(youtube_url) <= 2048 and youtube_url ~* '^https?://[^[:space:]]+$')),
  drop constraint if exists profiles_x_url_http_check,
  add constraint profiles_x_url_http_check
    check (x_url is null or (char_length(x_url) <= 2048 and x_url ~* '^https?://[^[:space:]]+$'));

-- Existing SELECT grants and RLS policies control public visibility.
-- Authenticated users may update these columns only on rows allowed by the
-- existing owner-scoped profiles UPDATE policy.
grant update (facebook_url, instagram_url, snapchat_url, youtube_url, x_url)
  on table public.profiles to authenticated;
