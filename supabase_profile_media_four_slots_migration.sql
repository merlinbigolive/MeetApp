-- MEEi profile media: expand the ordered profile photo/video gallery to four items.
-- Repository migration only. Do not apply to the live Supabase project without
-- explicit founder approval and a reviewed deployment plan.

begin;

alter table public.profile_media
  drop constraint if exists profile_media_position_check;

alter table public.profile_media
  drop constraint if exists profile_media_position_0_3_check;

alter table public.profile_media
  add constraint profile_media_position_0_3_check
  check (position between 0 and 3);

commit;
