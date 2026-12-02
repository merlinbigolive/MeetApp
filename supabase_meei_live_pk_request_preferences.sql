-- MEEi independent Live PK request preferences.
-- Apply after supabase_meei_privacy_settings_setup.sql.
-- Repository-only migration; not applied to any Supabase project.
-- Existing accounts default to ON to preserve current incoming 1V1 behaviour.

begin;

alter table public.user_privacy_settings
  add column if not exists receive_1v1_pk_requests boolean not null default true,
  add column if not exists receive_official_pk_requests boolean not null default true;

commit;
