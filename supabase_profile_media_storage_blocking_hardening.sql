-- MEEi: enforce global account blocks at the private Storage object boundary.
-- Apply after supabase_global_account_blocking_setup.sql and after the
-- usay-media bucket has been created as private by supabase_media_setup.sql.
-- Repository-only migration: validate in disposable/staging first.
-- Do NOT apply to production without separate explicit owner approval.

begin;

drop policy if exists "global_block_usay_media_select" on storage.objects;
create policy "global_block_usay_media_select" on storage.objects
as restrictive for select to authenticated
using (
  bucket_id <> 'usay-media'
  or exists (
    select 1
    from public.profiles owner_profile
    where owner_profile.id::text = (storage.foldername(name))[1]
      and (
        owner_profile.id = auth.uid()
        or not public.is_blocked_for_current_user(owner_profile.id)
      )
  )
);

commit;
