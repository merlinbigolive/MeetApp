-- Isolated PostgreSQL fixture for MEEi durable profile-media cleanup.
do $$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
alter role service_role bypassrls;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;
create or replace function auth.uid()
returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create or replace function auth.jwt()
returns jsonb language sql stable
as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant execute on function auth.jwt() to anon, authenticated, service_role;

create table public.profiles(id uuid primary key);
create table public.posts(id uuid primary key default gen_random_uuid(), media_path text);
create table public.profile_media(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('avatar','cover','post')),
  position smallint not null default 0,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image','video')),
  original_name text,
  updated_at timestamptz not null default now()
);
alter table public.profile_media enable row level security;
create policy profile_media_self_select on public.profile_media for select to authenticated using (user_id=auth.uid());
create policy profile_media_self_insert on public.profile_media for insert to authenticated with check (user_id=auth.uid());
create policy profile_media_self_update on public.profile_media for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy profile_media_self_delete on public.profile_media for delete to authenticated using (user_id=auth.uid());
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles, public.profile_media, public.posts to authenticated, service_role;
