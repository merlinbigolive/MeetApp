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

-- Match the app's profile constraints while including country_code for the
-- birthday marquee integration test. The production profile table is not
-- changed by this disposable fixture.
create table if not exists public.profiles (
  id uuid primary key,
  username text not null,
  display_name text not null default 'Meetapp User',
  country_code text
);

alter table public.profiles add column if not exists country_code text;


-- Minimal Supabase Auth/Realtime compatibility objects for runtime SQL tests.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to public;

create schema if not exists realtime;
create table if not exists realtime.messages (extension text not null);
alter table realtime.messages enable row level security;
create or replace function realtime.topic()
returns text
language sql
stable
as $$
  select current_setting('realtime.topic', true);
$$;
grant usage on schema realtime to authenticated, service_role;
grant select on realtime.messages to authenticated;
grant execute on function realtime.topic() to public;
