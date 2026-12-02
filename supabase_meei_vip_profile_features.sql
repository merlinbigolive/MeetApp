-- MEEi VIP profile presentation and marquee foundation.
-- Safe to add to the repository without applying it to production.
-- Apply only after reviewing the existing profile schema and RLS/grants.
--
-- VIP entitlement and verification approval are server-controlled. The mobile
-- client may edit only its own marquee text and enabled preference, and only
-- while a trusted backend has marked the profile as VIP-active.

alter table public.profiles
  add column if not exists vip_profile_active boolean not null default false,
  add column if not exists vip_blue_tick_approved boolean not null default false,
  add column if not exists vip_marquee_text varchar(25) not null default '',
  add column if not exists vip_marquee_enabled boolean not null default false;

comment on column public.profiles.vip_profile_active is
  'Server-controlled VIP profile entitlement; never writable by authenticated clients.';
comment on column public.profiles.vip_blue_tick_approved is
  'Server/admin-controlled identity verification approval; never writable by authenticated clients.';
comment on column public.profiles.vip_marquee_text is
  'VIP profile owner-authored marquee text, maximum 25 characters.';
comment on column public.profiles.vip_marquee_enabled is
  'VIP profile owner preference to display the saved marquee.';

create or replace function public.enforce_vip_profile_fields()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if tg_op = 'INSERT'
      and (new.vip_profile_active or new.vip_blue_tick_approved)
    then
      raise exception 'VIP entitlement and verification approval are server controlled'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE'
      and (
        new.vip_profile_active is distinct from old.vip_profile_active
        or new.vip_blue_tick_approved is distinct from old.vip_blue_tick_approved
      )
    then
      raise exception 'VIP entitlement and verification approval are server controlled'
        using errcode = '42501';
    end if;
  end if;

  new.vip_marquee_text := coalesce(new.vip_marquee_text, '');
  if char_length(new.vip_marquee_text) > 25 then
    raise exception 'VIP marquee text cannot exceed 25 characters'
      using errcode = '22001';
  end if;

  if not new.vip_profile_active then
    if coalesce(auth.role(), '') = 'service_role' then
      -- Expired/cancelled VIP access hides the marquee but preserves its text
      -- so a later renewal can restore the owner's saved message.
      new.vip_marquee_enabled := false;
    elsif tg_op = 'INSERT' then
      if new.vip_marquee_enabled or new.vip_marquee_text <> '' then
        raise exception 'VIP marquee is available only to active VIP profiles'
          using errcode = '42501';
      end if;
    elsif new.vip_marquee_enabled is distinct from old.vip_marquee_enabled
      or new.vip_marquee_text is distinct from old.vip_marquee_text
    then
      -- Do not block unrelated profile edits after expiry; only prevent
      -- clients from changing marquee fields while VIP is inactive.
      raise exception 'VIP marquee is available only to active VIP profiles'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists enforce_vip_profile_fields on public.profiles;
create trigger enforce_vip_profile_fields
before insert or update on public.profiles
for each row execute function public.enforce_vip_profile_fields();

-- Existing least-privilege profile grants are preserved; grant only the two
-- owner-editable marquee columns. RLS still limits updates to the profile owner.
grant update (vip_marquee_text, vip_marquee_enabled)
  on table public.profiles to authenticated;

-- Entitlement and verification columns remain readable through the existing
-- profile SELECT policy, but are not granted for client-side UPDATE.
revoke update (vip_profile_active, vip_blue_tick_approved)
  on table public.profiles from anon, authenticated;
