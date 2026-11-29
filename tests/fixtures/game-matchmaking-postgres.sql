-- Disposable PostgreSQL fixture for MEEi game matchmaking integration tests.
-- This is used only by CI's throwaway PostgreSQL service.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end
$$;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key,
  raw_app_meta_data jsonb not null default '{}'::jsonb
);

-- Keep the private schema intact because the marquee and matchmaking
-- integration suites share this disposable CI database.
drop function if exists public.games_set_matchmaking_profile(uuid, text, boolean) cascade;
drop function if exists public.games_queue_join(uuid, text) cascade;
drop function if exists public.games_queue_leave(uuid, text) cascade;
drop function if exists public.games_matchmaking_candidates(text, integer) cascade;
drop function if exists public.games_create_match_from_queue(text, uuid[]) cascade;

create table if not exists public.profiles (
  id uuid primary key,
  username text not null,
  country_code text
);
