-- MEEi Profile: bind each profile_media row to an object in its owner's kind folder.
-- Apply after supabase_media_setup.sql and supabase_profile_access_privilege_hardening.sql.
-- Repository-only security migration. Test in disposable/staging first.
-- Do NOT apply to production without separate explicit owner approval.
--
-- Prevent a modified client from attaching another account's Storage path to an
-- otherwise owner-scoped profile_media row. Keep the existing UI and upload paths.

begin;

drop policy if exists "profile_media_insert_self" on public.profile_media;
create policy "profile_media_insert_self" on public.profile_media
for insert to authenticated
with check (
  user_id = auth.uid()
  and (storage.foldername(storage_path))[1] = auth.uid()::text
  and (storage.foldername(storage_path))[2] = kind
);

drop policy if exists "profile_media_update_self" on public.profile_media;
create policy "profile_media_update_self" on public.profile_media
for update to authenticated
using (user_id = auth.uid())
with check (
  user_id = auth.uid()
  and (storage.foldername(storage_path))[1] = auth.uid()::text
  and (storage.foldername(storage_path))[2] = kind
);

commit;
