-- MEEi profile media: enforce the approved maximum of three cover items.
-- Legacy filename retained for repository history; this does not add a fourth slot.
-- Repository-only migration. Do NOT apply to production without explicit approval.
-- Stop safely rather than deleting any existing fourth-slot data.

begin;

do $$
begin
  if exists (
    select 1 from public.profile_media where position > 2
  ) then
    raise exception 'Profile media contains a position above 2; review existing rows before applying the three-slot limit.';
  end if;
end
$$;

alter table public.profile_media
  drop constraint if exists profile_media_position_check;
alter table public.profile_media
  drop constraint if exists profile_media_position_0_3_check;
alter table public.profile_media
  drop constraint if exists profile_media_position_0_2_check;

alter table public.profile_media
  add constraint profile_media_position_check
  check (position between 0 and 2);

commit;
