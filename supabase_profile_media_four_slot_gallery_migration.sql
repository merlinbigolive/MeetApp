-- MEEi Profile: expand the profile media gallery to its approved four slots.
-- Apply after supabase_media_setup.sql in a disposable/staging project first.
-- Repository-only migration. Do NOT apply to production without explicit approval.
-- Existing slot values 0..2 remain unchanged; this enables the fourth slot (3).

begin;

alter table public.profile_media
  drop constraint if exists profile_media_position_check;

alter table public.profile_media
  add constraint profile_media_position_check
  check (position between 0 and 3);

commit;
