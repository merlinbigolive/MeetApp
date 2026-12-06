# MEEi Profile Least-Privilege Security Proposal and Test Plan

Date: 2026-12-06
Branch: `feature/meei-product-v6-profile-integration`
Status: REVIEW DRAFT — NOT AN EXECUTABLE MIGRATION

## Safety boundary

This document is an isolated proposal only. It has not been applied to Supabase, run against production, or used to change any database object, grant, policy, row, storage object, or Auth setting. Do not paste the draft SQL into the production SQL editor.

The linked production project must remain unchanged until the owner separately approves a specific reviewed migration. A passing CI check is not database-security validation.

## Evidence reviewed

- Live read-only inspection recorded in `docs/MEEI_PROFILE_PERSISTENCE_AUDIT.md` (2026-12-06).
- Active app source: `App.tsx` on this branch.
- The active Profile loader selects profile fields and public/feed/comment paths read selected profile columns.
- The active Profile editor updates: `display_name`, `username`, `bio`, `website_url`, `profession_category`, `account_type`, `business_name`, `business_category`, `business_description`, `is_private`, `country_code`, `country_name`, `activity_status`. It currently also supplies `updated_at`.
- The startup country fallback separately updates `country_code`, `country_name`, and `updated_at`.
- Profile media uses `profile_media` upsert/update/delete plus Storage operations. Those permissions are a separate scope and must not be changed as part of a profiles-only patch.
- The live inspection observed RLS enabled on `public.profiles`, overlapping owner-update policies, and broad table grants to `anon` and `authenticated`, including `TRUNCATE`. RLS does not protect against TRUNCATE.
- The active app source does not, by itself, prove every onboarding, signup-trigger, admin, moderation, support, or public/anonymous read workflow.

## Security objectives

1. A client must never be able to TRUNCATE `public.profiles`.
2. A signed-in user may update only the profile fields the product explicitly permits, and only their own row.
3. Client roles must not update server-owned identity, moderation, verification, role, entitlement, audit, or lifecycle fields.
4. Public/profile reads must continue to obey the existing private-account, follower-approval, and block rules.
5. Signup/profile bootstrap must continue to work; do not revoke INSERT until its actual creation path is mapped.
6. Keep the existing Profile UI, layout, styling, and behavior unchanged unless separately requested.
7. Keep media-table and Storage authorization independently tested.

## Proposed privilege-hardening approach

### Stage A — preflight inventory (read-only)

Before drafting a final migration, capture and review:

- Effective table, column, schema, sequence, and function privileges for `anon`, `authenticated`, `service_role`, and `PUBLIC`.
- All RLS policies on `profiles`, including command, role, USING, and WITH CHECK expressions.
- All triggers and trigger functions on `profiles`, including function owner, SECURITY DEFINER status, and fixed `search_path`.
- All code call sites and database functions that INSERT, UPDATE, DELETE, or SELECT profiles.
- Signup/bootstrap behavior for Google OAuth and any future phone/email flow.
- Any admin/moderation/support workflow that legitimately updates profile fields.
- Whether anonymous clients are intentionally supported for any public profile surface.

Do not infer that a grant is unnecessary just because it is not used in the currently inspected screen.

### Stage B — narrow, low-risk privilege proposal

The following is a candidate statement for a disposable database review only. It removes the explicit TRUNCATE privilege from client-facing roles while leaving SELECT/INSERT/UPDATE/DELETE and RLS unchanged. It must still be checked against effective inherited grants and the actual deployed role setup before any production use.

```sql
-- REVIEW ONLY — DO NOT RUN IN PRODUCTION.
begin;

revoke truncate on table public.profiles
  from public, anon, authenticated;

-- Inspect effective ACLs and confirm client roles no longer have TRUNCATE.
select
  grantee,
  privilege_type,
  is_grantable
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'profiles'
  and privilege_type = 'TRUNCATE'
order by grantee;

-- In a disposable test DB, run the negative TRUNCATE test as anon
-- and authenticated. Roll back the test transaction afterwards.
rollback;
```

Note: the information_schema query is an inspection aid, not a complete substitute for checking inherited role membership and PostgreSQL ACLs. A final migration must include a verified postcondition using the effective privilege functions for the actual deployed roles.

### Stage C — column-level UPDATE restriction (not yet approved for executable SQL)

Do not generate or apply a final column-grant migration until Stage A is complete. The current UI editor writes the fields listed under Evidence reviewed, but:
- `updated_at` should ideally be assigned by a trusted database trigger rather than trusted from a client payload.
- `username_changed_at` must remain server-managed; the inspected username trigger does not currently implement cooldown bookkeeping.
- `display_font`, `created_at`, and any future role/verification/moderation/entitlement columns must not be client-editable.
- Existing table-level and column-level ACLs must both be accounted for. Revoking a table-level UPDATE grant alone does not prove that pre-existing column grants are gone.
- Existing RLS owner-row policy must remain in force; column privileges supplement rather than replace RLS.
- Do not grant INSERT/DELETE changes until signup/bootstrap and all relevant client workflows are mapped.

After the inventory, prepare an exact allowlist migration, with a reversible ACL snapshot/rollback script, and test it in a disposable database first.

## Security test plan

Run only against a disposable local/test Supabase project populated with synthetic users A and B. Do not use production users or production tables for destructive tests.

### A. Privilege and row-isolation tests

- [ ] `anon` cannot TRUNCATE `public.profiles`.
- [ ] `authenticated` cannot TRUNCATE `public.profiles`.
- [ ] User A cannot SELECT private profile fields belonging to user B unless the product's approved follower/visibility rules allow it.
- [ ] User A cannot UPDATE user B's profile row, even when supplying B's UUID directly.
- [ ] User A cannot DELETE user B's profile row.
- [ ] User A cannot INSERT a profile row for user B.
- [ ] The expected signup/bootstrap path can still create the signed-in user's own profile.
- [ ] Public profile reads still work exactly as intended for public accounts.

### B. Column allowlist tests

- [ ] User A can update each approved user-editable field on A's own row.
- [ ] User A cannot update `created_at`, `username_changed_at`, `display_font`, role, moderation, verification, entitlement, payout, or audit fields.
- [ ] User A cannot use a crafted REST payload to update fields omitted from the UI.
- [ ] User A cannot change the primary key or owner identity.
- [ ] `updated_at` is assigned by the trusted mechanism selected in the final design.
- [ ] Username normalization, reserved-name rejection, uniqueness under concurrent claims, and cooldown are enforced server-side.

### C. Privacy and policy regression tests

- [ ] Public profile is readable through the intended public path.
- [ ] Private profile is not exposed to an unapproved viewer.
- [ ] An accepted follower sees only the fields allowed by product policy.
- [ ] A blocked user cannot bypass visibility restrictions through feed, search, comments, or profile-media queries.
- [ ] Duplicate/overlapping owner-update policies are reconciled without weakening the effective policy.
- [ ] No new broad policy such as `USING (true)` or `WITH CHECK (true)` is introduced.

### D. Profile-media and Storage isolation tests

- [ ] User A cannot insert a `profile_media` row for user B.
- [ ] User A cannot update or delete user B's media row.
- [ ] User A cannot upload, replace, or remove an object under user B's Storage path.
- [ ] A signed URL is issued only after the relevant row/object authorization check.
- [ ] Avatar replacement failure does not orphan or delete the wrong object.
- [ ] Cover/featured-media reorder interruption is detected and recoverable.
- [ ] Existing private/block visibility rules are respected by media URL creation.

### E. Auth and lifecycle regression tests

- [ ] Google OAuth first sign-in still creates/loads exactly one own profile.
- [ ] Existing account sign-in loads the same profile without duplicate creation.
- [ ] Sign-out clears profile state.
- [ ] Account switching reloads the correct profile and does not briefly display the previous account's private data.
- [ ] A failed profile update leaves the editor state recoverable and does not show a false success.
- [ ] The Profile UI has no visual/layout changes from this security-only work.

## Acceptance gates

A proposed migration is not ready for production until all of the following are true:

1. Stage A inventory is complete and reviewed.
2. Exact allowlist and rollback SQL are generated from the verified live schema/ACL snapshot.
3. Migration succeeds on a disposable database.
4. All applicable tests above pass, including direct API/RLS tests (not only UI tests).
5. Signup, public-profile, private-profile, and media workflows pass regression checks.
6. A reviewed diff and explicit production change list are presented to the owner.
7. The owner separately approves the exact production migration.

## Explicit non-actions

- No production SQL was executed.
- No production grant, RLS policy, trigger, table, row, Storage object, or Auth setting was changed.
- No app source or Profile UI was changed.
- No Creator Center, payout, payment, or admin authorization behavior was changed.
- No PR merge or deployment was performed.


## Read-only inventory addendum (2026-12-06)

This addendum records a second read-only pass against the linked project and the active feature branch. It does not authorize or perform any database changes.

### Confirmed application call sites

- `AuthGate.tsx` checks for the authenticated user's profile row and, if missing, inserts `id`, `username`, and `display_name`. Therefore, do **not** revoke `INSERT` from `authenticated` until signup/bootstrap is moved to and verified through a trusted server-side path. The existing `profiles_insert_own` / `profiles_insert_self` policies both require `id = auth.uid()`.
- `App.tsx` updates the owner row with the editable fields listed above and currently includes `updated_at`. A startup fallback also updates `country_code`, `country_name`, and `updated_at`.
- `LiveBroadcastModal.tsx` reads the signed-in user's country and, in a viewer path, reads a profile by viewer ID.
- `meei-contact-discovery` and `livekit-control` use an admin/service client for profile reads. These server-side paths do not establish a need for client `anon` UPDATE.
- No direct `profiles` delete call was found in the inspected active call sites, but account-deletion and admin workflows still require a complete repository/Edge Function audit before changing DELETE privileges.

### Live ACL and effective privilege observations

Read-only inspection returned:

- Table ACL: `postgres=arwdDxtm/postgres`, `anon=arwdDxtm/postgres`, `authenticated=arwdDxtm/postgres`, `service_role=arwdDxtm/postgres`.
- Effective `has_table_privilege`: `anon` and `authenticated` both currently have TRUNCATE and UPDATE; `authenticated` also has INSERT and DELETE.
- No per-column ACL was present on the 18 current profile columns; the table-level UPDATE grant therefore makes UPDATE effective on every column, including `id`, `display_font`, `created_at`, `updated_at`, and `username_changed_at`.
- The live `profiles` RLS policy set includes two equivalent INSERT-own policies, two equivalent UPDATE-own policies, one permissive SELECT visibility policy plus restrictive private-visibility and block-check policies. Both UPDATE policies use owner checks in USING and WITH CHECK.
- The username trigger is `BEFORE INSERT OR UPDATE OF username`, and its function is SECURITY DEFINER, owned by postgres, with fixed `search_path = public, pg_temp`. It normalizes username and enforces format/reserved names, but does not set `username_changed_at` or implement a cooldown. The function ACL observed does not grant EXECUTE to anon/authenticated; the trigger invokes it internally.
- Three profile-related SECURITY DEFINER RPCs inspected (`get_profile_follow_counts`, `get_profile_likes_count`, `get_profile_post_engagement`) have EXECUTE for authenticated but not anon. Keep them in scope for function-body authorization review; do not mass-revoke.

### Revised migration sequencing

1. A narrowly scoped TRUNCATE revoke is the first candidate change because no app callsite requires client TRUNCATE and RLS does not govern TRUNCATE. Still verify effective privileges in a disposable database after the revoke.
2. Preserve authenticated INSERT for now because AuthGate currently performs client-side own-row bootstrap. Preserve existing owner INSERT RLS checks. A future migration to trusted server-side bootstrap could permit revisiting this grant.
3. Do not revoke DELETE yet: perform a repository-wide search for account deletion, profile cleanup, moderation, and admin flows first.
4. Column-level UPDATE restriction requires a coordinated code/database sequence. The active app currently includes `updated_at` in update payloads; excluding that column immediately would cause the entire PostgREST update request to fail. First remove client-supplied `updated_at` from those app payloads and establish a trusted timestamp trigger or equivalent server mechanism, then test the app, then propose revoking table-level UPDATE and granting only the verified editable column allowlist.
5. The candidate allowlist (subject to full callsite and policy review) is: `username`, `display_name`, `bio`, `website_url`, `profession_category`, `activity_status`, `is_private`, `account_type`, `business_name`, `business_category`, `business_description`, `country_code`, and `country_name`. Do not implement this allowlist until the `updated_at` client writes are removed and any other legitimate writer paths are mapped.
6. Do not change SELECT grants or policies as part of the first privilege patch. Current anonymous table grants do not bypass RLS; anonymous visibility must be tested separately against actual API requests.

### Additional tests added

- [ ] Google OAuth first-login path can create exactly one own profile with the current bootstrap flow.
- [ ] Authenticated INSERT remains limited to `id = auth.uid()`; attempt a forged user B ID and confirm denial.
- [ ] A client UPDATE attempting to change `id`, `display_font`, `created_at`, or `username_changed_at` is denied after the future allowlist migration.
- [ ] Current app save payloads no longer include `updated_at` before the column is removed from the client's UPDATE grant.
- [ ] Trusted timestamp behavior updates `updated_at` on profile changes without accepting a client-supplied timestamp.
- [ ] Test actual anonymous REST requests for SELECT/INSERT/UPDATE/DELETE; do not infer row visibility from table grants alone.
- [ ] Repository-wide search covers Edge Functions, account deletion, moderation/admin tools, signup triggers, and SQL functions before DELETE or INSERT grants are changed.



### Read-only follow-up: lifecycle, trigger, and database-function pass (2026-12-06)

This pass adds evidence but does not claim the full account-deletion/admin inventory is complete.

- Exact feature-branch `AuthGate.tsx` confirms client-side own-profile bootstrap: it checks by `session.user.id` and inserts only `id`, `username`, and `display_name` when absent. Keep authenticated INSERT and the own-row RLS condition until that workflow is deliberately migrated and regression-tested.
- Exact feature-branch `App.tsx` confirms two `profiles` UPDATE callsites: startup country fallback (`country_code`, `country_name`, `updated_at`) and Profile save (the candidate editable fields plus `updated_at`). Both currently rely on client-supplied `updated_at`.
- The active `App.tsx` source also contains multiple profile SELECT paths for current profile, discover/feed/comment authors, and public profile display. Follow/unfollow/block operations target their own relationship tables, not `profiles`.
- The inspected `supabase/functions/livekit-control/index.ts` and `meei-contact-discovery/index.ts` use service/admin clients for profile reads. These are server-side read paths, not evidence of client profile DELETE or UPDATE needs.
- Live trigger inspection found one non-internal trigger on `public.profiles`: `profiles_enforce_meei_username_policy` (BEFORE INSERT OR UPDATE OF username), invoking a SECURITY DEFINER function owned by postgres with fixed `search_path=public, pg_temp`. The inspected `auth.users` trigger relates to contact-lookup invalidation on phone changes, not profile creation/deletion.
- Live `pg_proc` source-pattern inspection across profile-referencing functions found no direct `INSERT INTO public.profiles`, `UPDATE public.profiles`, `DELETE FROM public.profiles`, or `TRUNCATE public.profiles` statements in the inspected public/private function set. Several SECURITY DEFINER functions read profiles for visibility, follow, Live, and engagement checks; their individual authorization logic and EXECUTE grants remain a separate review. This pattern scan is not a substitute for reviewing every function body or indirect/dynamic SQL.
- Repository tree inspection found the current Edge Function directories `livekit-control`, `meei-contact-discovery`, and `send-message-push`. The two profile-reading functions above were inspected. No account-deletion Edge Function was identified in the tree, but that alone does not rule out deletion via Auth admin tooling, an external workflow, cascade behavior, or an uninspected SQL path.
- The admin report-queue SQL checks the JWT `app_metadata` claim `meei_role` and references `profiles` for reviewer foreign-key integrity; it does not establish a general profile-edit/delete workflow. Live moderation controls and admin authorization must be inventoried separately before any DELETE grant change.

### Remaining blockers before DELETE or final UPDATE changes

1. Obtain a complete exact-branch source inventory for all `profiles` REST callsites, Auth Admin deletion workflows, admin/moderation actions, SQL migrations/functions, and relevant foreign-key cascades.
2. Confirm whether account deletion is intentionally absent, handled externally, or handled by Supabase Auth cascade; inspect the live FK graph and any configured Auth hooks before changing DELETE.
3. Do not change DELETE, INSERT, SELECT, or RLS policies in this phase.
4. Do not issue the final column UPDATE ACL until `updated_at` is removed from both client update payloads, a trusted timestamp mechanism is designed, and the app save/country fallback paths are regression-tested. No source change has been made.
5. Treat the Stage B TRUNCATE revoke as a candidate only; no disposable database is currently confirmed available, and no production grant has been changed.



### Read-only follow-up: foreign-key deletion impact and exact-branch function review (2026-12-06)

This pass used read-only live schema inspection and exact feature-branch file fetches. No database or application changes were made.

- The live foreign-key graph returned 28 constraints referencing public.profiles(id) across public tables and one private-schema table.
- 26 constraints use ON DELETE CASCADE; two reviewer/actor reference constraints use ON DELETE SET NULL (post_reports.reviewed_by and live_pk_battles.ended_by). Cascading references include posts, profile media, follows, subscriptions, comments, likes, reactions, saved posts, post views, blocks, Live sessions/chat/moderation records, PK battle records, and private creator boost records.
- This makes account deletion a high-impact lifecycle operation. A profile deletion can remove substantial user-generated and relationship data through cascades; the retention implications for moderation/audit history must be explicitly reviewed. Do not infer that the current FK graph is a complete account-deletion policy.
- Exact feature-branch fetches succeeded for App.tsx, meei-contact-discovery/index.ts, livekit-control/index.ts, and send-message-push/index.ts. No direct profiles.delete(), auth.admin.deleteUser(), or profile-deletion callsite was found in those inspected files. send-message-push deletes invalid push-token rows only; that is not profile deletion.
- The inspected Edge Functions use the service/admin client to read profiles in contact discovery and Live privacy checks. Live moderation uses dedicated RPCs and moderation tables; it does not demonstrate a need for client roles to delete profile rows.
- A live source-pattern scan of non-system database functions that reference profiles found no direct profile-table INSERT, UPDATE, DELETE, or TRUNCATE statement in the returned function sources. Several SECURITY DEFINER functions read profiles for visibility and authorization. This scan cannot exclude indirect calls, dynamic SQL, Auth hooks, Dashboard/admin operations, or external services.
- The live FK results are evidence of cascade effects, not proof of the intended 30-day account-deletion lifecycle. The product's soft-delete/retention window, restore window, legal holds, storage-object cleanup, and final Auth-user deletion sequence remain unverified.

### Updated lifecycle decision

- Keep client DELETE unchanged for now; do not revoke or grant it as part of the first patch.
- Before any account deletion implementation or DELETE privilege change, map the intended deletion lifecycle end-to-end: request/confirmation, grace period, cancellation/restore, server-side authorization, Auth user deletion, profile FK cascades, Storage object cleanup, and audit/retention exceptions.
- Specifically review whether moderation/report audit rows should survive account deletion rather than being removed by CASCADE. If they must survive, design a privacy-preserving retained actor reference before changing any FK.
- Do not treat the absence of a direct delete call in the inspected app files as proof that no legitimate deletion workflow exists.
- No production DDL/DML, grants, policies, triggers, Auth settings, app source, PR merge, or deployment occurred in this pass.


### Read-only follow-up: Auth-user linkage and Storage lifecycle (2026-12-06)

- Exact feature-branch `App.tsx` inspection found per-item profile-media deletion: delete the matching `profile_media` row, then remove its one Storage object from `usay-media`. It is not an account-wide deletion workflow. Other Storage removals in the inspected file are failed-upload cleanup or replacement cleanup; sign-out calls `supabase.auth.signOut()` only.
- Exact feature-branch `AuthGate.tsx` still creates a missing own profile by client-side INSERT. No `auth.admin.deleteUser()` or account-delete request flow was found in these two inspected application files.
- Live Storage inspection found `usay-media` is private, with a 50 MiB file-size limit and no lifecycle configuration. The bucket allows image/video MIME types. `usay-chat-audio` is also private, has a 25 MiB limit, and no lifecycle configuration. No automatic object-expiry rule was visible in the bucket metadata.
- Current `usay-media` Storage policies include owner-folder INSERT/UPDATE/DELETE checks and several authenticated SELECT policies for own, visible profile media and eligible posts, including block/private visibility checks. The policy set is non-trivial and should be tested independently; do not modify it in the profiles privilege patch.
- A live foreign-key inspection found **no FK constraints referencing `auth.users(id)`** in the inspected database schemas. In particular, the current schema does not establish a declarative FK cascade from Auth-user deletion to `public.profiles`. This raises an unresolved orphan-profile possibility if an Auth user were deleted without a separate trusted cleanup process. This is a schema observation, not proof of the actual Auth deletion behavior or dashboard configuration.
- The inspected non-internal trigger on `auth.users` is an AFTER UPDATE trigger for phone/phone-confirmation changes that deletes contact-discovery lookup rows. No Auth-user DELETE trigger was found in that trigger inventory.
- Auth provider settings, Auth hooks, dashboard-side deletion behavior, external cleanup jobs, and full repository-wide account deletion are not confirmed by these inspections. Do not infer that deleting an Auth user will clean up profile rows or Storage objects.

### Required account-deletion design gates

1. Decide and document the account lifecycle: user request, re-authentication/confirmation, 30-day grace period, cancellation/restore, final deletion, and notification/audit events.
2. Implement deletion through a trusted server-side workflow only; never expose the service-role key or rely on client-side deletion of other users' rows/objects.
3. Explicitly handle both possible orphan directions: Auth user deleted while profile remains, and profile deleted while Auth user remains.
4. Inventory every Storage object belonging to the account across `usay-media`, `usay-chat-audio`, and any later buckets. Delete objects in bounded, retryable batches and verify cleanup; database cascades alone do not delete Storage object bytes.
5. Decide which moderation/report/security audit records must survive, with a privacy-preserving retained actor reference where appropriate, before accepting CASCADE behavior.
6. Add idempotency, retries, failure-state tracking, observability, and a final reconciliation job. A partially completed deletion must not silently leave an account in an ambiguous state.
7. Test the full lifecycle in a disposable project with synthetic accounts and media before any production rollout.

No Auth settings, triggers, FKs, Storage policies, bucket settings, app source, production data, or privileges were changed in this pass.


### Read-only follow-up: targeted SQL and Edge Function lifecycle scan (2026-12-06)

This was a targeted scan of relevant SQL setup files and all three Edge Function entrypoints present in the exact feature-branch tree. It is not represented as an exhaustive review of every SQL statement in every root-level setup script.

- `supabase_media_setup.sql` defines `profile_media.user_id` with `REFERENCES public.profiles(id) ON DELETE CASCADE`. Its Storage policies govern read/upload/update/delete authorization on `storage.objects`; the inspected file does not define an account-wide Storage-object purge or a Storage lifecycle expiry rule. A relational cascade therefore must not be treated as proof that object bytes are removed.
- `supabase_global_blocking_media_storage_hardening.sql` changes the Storage SELECT policy for blocked users; it does not provide account-deletion cleanup.
- `supabase_global_account_blocking_setup.sql` includes relationship cleanup when a user explicitly blocks/unblocks another account (deletes from follow/block relationship tables). Those operations are not profile/account deletion.
- `supabase_post_reports_admin_queue_setup.sql` adds `reviewed_by` referencing `public.profiles(id) ON DELETE SET NULL`; it retains the report row while allowing the reviewer reference to be nulled. No report-retention or purge schedule was found in this targeted file.
- `supabase_live_moderation_permission_hardening.sql` contains moderation RPC hardening; the targeted scan did not identify an account/profile deletion routine there.
- The exact-branch `livekit-control` Edge Function includes stale/unactivated Live-room cleanup and marks Live sessions ended; it is operational Live-room cleanup, not account deletion or profile-media object cleanup. The inspected `meei-contact-discovery` and `send-message-push` entrypoints did not expose account deletion or Storage object removal in the targeted pattern scan.
- The exact-branch `supabase_meei_username_policy_setup.sql` contains the username-policy function; it is not an account lifecycle/deletion handler.
- These targeted findings are consistent with the prior app-source inspection: no verified account-wide deletion workflow or trusted Storage-object cleanup pipeline has been established. Absence in these reviewed files is not proof that no external dashboard, provider workflow, unreviewed SQL script, or out-of-repository job exists.

### CI and review-state recheck (2026-12-06)

- GitHub Actions for head commit `84f38213936ba65bcd4272dea055803b1dca25f3` returned two completed successful checks: MEEi Dependency Security Audit and MEEi TypeScript Check.
- PR #40 remains open, draft, and unmerged. These two checks do not establish SQL/RLS/Storage security, disposable-database test success, Expo export, or Android build success.
- No production database, Auth setting, Storage object, app source, or UI change was made by this audit.


### Read-only follow-up: profile RPC source drift and SECURITY DEFINER execution review (2026-12-06)

This pass compared exact feature-branch SQL setup files with the currently deployed function definitions and ACLs. It made no database or application changes.

#### Live function inventory summary

- Live catalog counts: 48 SECURITY DEFINER functions in `public` and 8 in `private`.
- All 56 inspected SECURITY DEFINER functions have an explicit function-level `search_path` setting in the live catalog.
- Effective privilege inspection returned zero SECURITY DEFINER functions executable by `anon` in either schema.
- 38 public SECURITY DEFINER functions are executable by `authenticated`; this is not by itself a finding of vulnerability. Each exposed RPC still needs its own caller authorization, row/target validation, and output-scope review.
- The 11 targeted live profile/Live/messaging RPCs inspected had explicit fixed search paths and no `anon` EXECUTE privilege. Their ACLs explicitly listed postgres, authenticated, and service_role as applicable; no PUBLIC/anon execute grant was observed in the returned ACLs.

#### Profile RPC authorization confirmed in live definitions

- `get_profile_follow_counts` and `get_profile_likes_count` require a signed-in caller, reject/null-return for blocked targets, require self/public/accepted-follower visibility, and count only accepted follow relationships where applicable.
- `get_profile_post_engagement` requires `auth.uid()` to be non-null, applies block checks, and restricts rows to owner, public non-private posts, or accepted-follower posts.
- `search_discover_profiles` requires authentication, applies per-user rate limiting, excludes blocked targets, and masks non-public details for private profiles.
- `get_public_search_posts` applies rate limiting, public visibility, non-private owner, and block checks.
- `record_public_post_view` requires authentication and records only public video views for non-private, non-blocked creators.
- Targeted Live RPC checks confirmed explicit authentication and current-session/membership or creator-ownership checks in the inspected live definitions. This is not a complete audit of every RPC.

#### Important repository SQL source-drift / replay risk

The following exact-branch setup files contain earlier definitions that are weaker or less complete than the currently deployed function definitions and later hardening scripts:

- `supabase_profile_counts_setup.sql`: its follow-count function does not include the live accepted-follow status filter or the live block-target check.
- `supabase_profile_likes_setup.sql`: its likes-count function does not include the live block-target check and uses a less explicit follower-approval condition.
- `supabase_profile_post_engagement_setup.sql`: its function does not include the live block check.
- `supabase_username_search_setup.sql`: its profile-search function lacks the later rate-limit and global-block filters present in the current live function.
- `supabase_search_discovery_setup.sql`: its original search/view functions predate later rate-limit and global-block hardening. Later scripts such as `supabase_meei_profile_video_search_rate_limits.sql` and `supabase_global_blocking_integration_hardening.sql` provide stronger definitions.

The currently inspected live function definitions include the later protections; this is a **repository replay/order risk**, not evidence that the live database currently lacks those protections. Re-running an older setup file after its hardening counterpart could replace a stronger function body with an older definition. Do not re-run these legacy setup scripts in production as standalone files. A future cleanup should identify one canonical ordered migration history or clearly label superseded SQL files, then test the full bootstrap sequence in a disposable project.

#### Next review gates

1. Compare every remaining exact-branch root SQL setup file that defines or replaces profile, Live, follow, report, or storage authorization functions against the live deployed definitions.
2. Build a canonical dependency/order map so a stale setup file cannot silently undo a later security hardening.
3. Review the remaining authenticated SECURITY DEFINER RPCs in focused batches, prioritizing functions accepting caller-supplied actor IDs, target IDs, admin claims, or storage paths.
4. Keep the profile table privilege proposal separate; no grant, policy, function, trigger, or source change is authorized by this audit.
5. No disposable database was available/confirmed for destructive negative tests; no such tests were run.

No production DDL/DML, grants, policies, triggers, Auth settings, Storage objects, app source, Profile UI, Creator Center kit, PR merge, or deployment occurred in this pass.


### Read-only follow-up: authenticated profile/block/admin RPC batch (2026-12-06)

A focused live-definition review was completed for the following authenticated SECURITY DEFINER functions. This records source-level authorization observations, not proof of runtime behavior under every JWT or policy state.

- `block_user(target_user_id)`: derives actor from `auth.uid()`, rejects unauthenticated/self/null targets, verifies target profile exists, creates the block as the caller, and severs follow relationships in both directions.
- `unblock_user(target_user_id)`: requires `auth.uid()` and deletes only the caller's own block row.
- `is_blocked_for_current_user(other_user_id)`: returns false for null/anonymous/self and checks blocks in both directions for a signed-in caller.
- `request_profile_follow(target_user_id)`: derives requester from `auth.uid()`, rejects null/self targets, checks symmetric global blocking and target existence, and chooses pending vs accepted based on the target profile's private setting.
- `is_live_moderator(target_session_id,target_user_id)`: requires authentication and confirms the caller is the owner of the current active Live session before checking the target moderator assignment.
- `set_live_moderator(target_session_id,target_user_id,make_moderator)`: requires authentication and verifies the caller owns the current active Live session; rejects invalid/self moderator targets and prevents assigning a globally blocked account.
- `review_post_report(target_report_id,next_status,reviewer_note)`: requires a signed-in user and server-managed `app_metadata.meei_role = admin`; validates status/note length and only updates a pending report.
- These inspected functions use fixed function-level search paths and the live ACL inventory showed no anon execution for them.

No direct authorization bypass was identified in this focused source review. This does not replace synthetic two-account API tests, JWT-claim tests, concurrency tests, or review of the remaining authenticated SECURITY DEFINER functions. Keep the existing admin role policy (server-managed app_metadata only); do not rely on client-editable user_metadata.

#### Remaining work

- Continue reviewing the remaining authenticated SECURITY DEFINER RPCs, especially Live PK/server-actor functions, membership transitions, and message/conversation functions.
- Complete root SQL file dependency/replay inventory and identify superseded definitions before any clean bootstrap plan is proposed.
- Disposable test project and negative API tests remain unconfirmed/unrun.
- No production DDL/DML, grants, policies, triggers, Auth settings, Storage objects, app source, Profile UI, Creator Center kit, PR merge, or deployment occurred.


### Read-only follow-up: Live PK, messaging, trigger ACLs, and SQL replay hazards (2026-12-06)

Scope: live Supabase catalog/function definitions and exact-branch SQL setup files. No SQL was executed against the database and no repository file was changed during the inspection.

#### Live PK RPC authorization and execution
- The three server-actor Live PK functions (create_live_pk_invite_server, respond_live_pk_invite_server, moderate_live_pk_viewer_server) currently have EXECUTE only for service_role; neither anon nor authenticated can execute them. Their function bodies accept an actor_id argument and validate Live/session/participant or moderator relationships, but do not independently bind that argument to auth.uid(). This is acceptable only behind a trusted service-role backend that derives the actor from a verified user session and never forwards a client-supplied actor ID unchecked. The service-role key must remain server-side.
- Authenticated viewer-facing PK RPCs (get_live_pk_state, get_live_pk_chat_messages, list_my_live_pk_invites) use auth.uid(), check Live entry, and enforce active membership/side access before returning PK data. The PK chat function also limits messages and applies moderation filters.
- get_live_pk_state is not a pure read: it expires/ends/cancels stale battle rows before returning state. It is authenticated-only and scopes these transitions to battles associated with the supplied session. Document this side effect and cover it with concurrency/idempotency tests.
- check_live_entry requires a signed-in user and valid username, rejects symmetric global blocks and creator blocks/kickouts, and permits the creator. Its effective EXECUTE grant is authenticated/service_role, not anon.
- set_live_moderator checks that the caller is the active Live creator using auth.uid(), validates the target and null boolean, and blocks globally blocked moderators. moderate_live_viewer checks creator/moderator role, restricts moderator actions, and validates target/action. review_post_report checks a signed-in JWT app_metadata.meei_role='admin', validates status/note, and records auth.uid() as reviewer.
- These source observations do not replace two-account tests for block symmetry, moderator revocation races, forged actor IDs against service endpoints, expired sessions, and direct RPC denial.

#### Trigger function ACLs and setup-file drift
- Live non-internal trigger inventory shows the Live PK trigger functions sync_live_pk_session_locks() and end_live_pk_when_session_ends() are SECURITY DEFINER and currently not executable by anon/authenticated; EXECUTE is granted only to postgres/service_role. This matches the dedicated supabase_live_pk_trigger_function_permissions.sql hardening file.
- The live messaging push trigger is send_meei_push_after_message_insert and invokes public.notify_meei_message_push(). The root file supabase_trigger_function_execute_hardening.sql instead references the old name public.notify_cuckoo_message_push(). Treat that script as stale and do not replay it unchanged: on a database without that old function it can fail before completing later statements, and it does not explicitly target the currently installed MEEi function name.
- The same trigger inventory shows prevent_conversation_member_change() is a SECURITY INVOKER trigger function with default PUBLIC/anon/authenticated EXECUTE. It cannot be invoked as an ordinary RPC because PostgreSQL trigger functions can only run as triggers, so this is not evidence of an authorization bypass; nevertheless, its broad EXECUTE ACL is unnecessary and should be considered for least-privilege cleanup only after disposable-database tests confirm trigger creation and firing remain unaffected.
- Private trigger helpers for contact lookup, conversation creation, message-send guard, and Live boost popup currently have postgres-only EXECUTE ACLs and are not exposed to anon/authenticated.
- The root supabase_security_null_input_fail_closed_hardening.sql is a DO block that rewrites four function definitions by exact text replacement. It is not a harmless declarative migration: it raises if any expected source fragment differs. Its header says it was applied directly to the project, but it must not be replayed blindly on another schema/version. Reconcile the live function definitions and source fragments first.
- The Live PK core script creates tables, indexes, RLS, function definitions, grants, triggers, and a backfill. It is a multi-stage bootstrap script, not a safe generic re-run/migration. Its dedicated trigger-permission file is a later hardening step. The generic SECURITY DEFINER hardening script covers a set of earlier RPCs but does not include the PK RPCs; the PK core script itself establishes service-role-only access for the server-actor endpoints and authenticated-only access for viewer endpoints.
- A safe deployment order cannot be inferred from filename order. Build a dependency graph from actual object references and trigger/policy dependencies in a disposable database, then produce a versioned migration plan. Do not replay root SQL files against production.

#### Verification snapshot
- PR #40 remains open, draft, and unmerged at head commit 3280c1188bae9bff8746dc938ddeb30e5086d5d3.
- GitHub Actions for that head commit returned successful completed runs for MEEi TypeScript Check and MEEi Dependency Security Audit. This does not establish app runtime, Expo export, database test, or Android APK success.
- Production database, Auth, Storage, policies, grants, rows, and application UI were not changed by this follow-up.


### Read-only follow-up: private messaging, voice attachments, and push delivery (2026-12-06)

Scope: live catalog, RLS policies, Storage policies, trigger definitions, exact-branch App.tsx, SQL setup files, and send-message-push Edge Function. No SQL was executed and no application source or UI was changed.

#### Direct messaging authorization
- conversations and messages both have RLS enabled. Their permissive participant policies restrict SELECT to one of the two conversation members and INSERT to an authenticated participant. Additional restrictive global-block policies require the counterpart not to be blocked in either direction. Conversation creation also has a BEFORE INSERT SECURITY DEFINER guard requiring auth.uid() to be one participant, forbidding self/invalid pairs, checking global block status, rate-limiting creation, and setting server timestamps.
- messages has a BEFORE INSERT SECURITY DEFINER guard requiring sender_id=auth.uid(), verifying the caller is a participant in the conversation, rejecting global blocks, validating body/type/voice metadata, checking voice object ownership/path, rate-limiting sends, and setting created_at/read_at server-side. A database trigger prevents conversation participant IDs from being changed. The app uses direct participant-scoped conversation/message SELECT and INSERT, so those authenticated grants/policies are required by current App.tsx flows.
- mark_conversation_read is SECURITY DEFINER and authenticated-only. It requires auth.uid(), checks the caller belongs to the target conversation and global-block state, and updates only unread messages from the other participant. Its source includes a second participant-existence check after the stronger availability check; redundant, not a demonstrated bypass.
- Current RLS policy inventory has no DELETE policy for conversations or messages, although authenticated has table-level DELETE grants; RLS therefore denies ordinary authenticated deletes. No direct message/conversation delete call was found in the reviewed App.tsx message-flow range. Confirm all app/Edge Function callsites before considering grant cleanup.
- Catalog privileges show anon has table-level SELECT/INSERT grants on conversations and messages, but the applicable RLS policies are TO authenticated only. This does not grant anon rows under the current RLS policy set, but is unnecessary exposure at the SQL privilege layer and should be reviewed for revocation after confirming no anonymous-auth flow depends on it. Do not change grants as part of this audit.
- The current table policies are not FORCE ROW LEVEL SECURITY. Table owners and BYPASSRLS roles can bypass RLS as expected; service-role backend use must remain trusted and server-side.

#### Voice message Storage
- usay-chat-audio is private. The current Storage policies require authenticated access and conversation membership for reads/uploads; uploads must use the caller's own first path segment and an existing conversation ID as the second segment. A separate restrictive global-block policy suppresses read/upload when either user has blocked the other. Deletion is restricted to the uploader's own first path segment.
- The message-send trigger additionally verifies the audio object exists in usay-chat-audio, is owned by auth.uid(), and matches the strict user-id/conversation-id/numeric-timestamp.wav path. The app creates one-hour signed URLs only after participant-scoped message retrieval.
- Read policy allows either participant in a conversation to read voice objects uploaded by either participant. This matches the shared-conversation use case; two-account tests should still verify block/unblock transitions and expired signed URL behavior. Storage object deletion after a message or account deletion is not automatically guaranteed by database row cascades and remains a separate cleanup concern.

#### Push token privacy and message push delivery
- user_push_tokens has RLS enabled. Live catalog has SELECT revoked from anon/authenticated, and App.tsx registers tokens and updates sound preference through authenticated SECURITY DEFINER RPCs rather than direct table reads. Current direct authenticated INSERT/UPDATE/DELETE grants and own-row policies remain present; no direct table DML call was found in the reviewed App.tsx section. Review whether these grants are still needed before any future narrowing.
- register_my_push_token derives user_id from auth.uid(), validates token length/platform, and refuses reassignment of an existing token owned by another account. set_my_push_sound_preference updates only rows for auth.uid(). Push tokens FK to auth.users with ON DELETE CASCADE.
- notify_meei_message_push is a SECURITY DEFINER trigger function with fixed search_path and EXECUTE only for postgres/service_role. It reads the webhook secret from Vault and sends the inserted message record to the Edge Function. The Edge Function rejects non-POST requests and validates the shared secret before parsing the payload; it confirms the sender is a conversation participant, suppresses delivery if either account has blocked the other, fetches only the recipient's tokens with service_role, avoids including voice transcript/audio content in voice push text, batches Expo sends, and deletes DeviceNotRegistered tokens.
- The Edge Function has a service-role client; this is safe only while its service-role key and webhook secret remain server-side. Do not expose either in app bundles, logs, or client-visible settings. The handler currently accepts both MEEi and legacy Cuckoo header/env names for transition compatibility.

#### Messaging and push SQL replay hazards
- Live trigger/function names are send_meei_push_after_message_insert and public.notify_meei_message_push(). The root supabase_push_notifications_setup.sql also defines the MEEi function name and trigger, but is a bootstrap script that creates a bucket/table/policies/secret and emits the decrypted Vault secret in its final SELECT. Do not run it casually against production or paste its SELECT output into chat/issues.
- supabase_meei_push_webhook_secret_migration.sql defines/renames public.notify_cuckoo_message_push() to notify_meei_message_push(). Since the live database already has notify_meei_message_push(), replaying this migration unchanged may fail at the rename due to the destination function already existing. Treat it as one-time transition migration, not idempotent bootstrap.
- supabase_trigger_function_execute_hardening.sql still names notify_cuckoo_message_push(), while the live trigger invokes notify_meei_message_push(). That hardening script is stale for the current live function name and must not be replayed unchanged.
- The push token privacy hardening file is consistent with the live SELECT revocation. Keep the separate secure-RPC setup and push-notification bootstrap distinct in any future migration dependency map; do not infer a safe order from filenames.

#### Verification and limits
- The exact App.tsx flow reviewed uses participant-scoped direct reads/inserts for conversations/messages, mark_conversation_read RPC, voice upload to the private bucket, and signed URL creation. It registers push tokens and sound preferences through RPCs.
- No production schema, policies, grants, Vault secrets, Edge Functions, Storage objects, rows, or app UI were changed.
- Follow-up tests still required: two-account conversation isolation; forged sender_id and other-user conversation IDs; block in both directions during send/read/voice fetch/push; malformed voice paths and foreign-owned objects; signed URL expiry; duplicate push token ownership; Expo invalid-token cleanup; and no push delivery after either party blocks the other.


## Read-only follow-up: admin role boundary and report moderation (2026-12-06)

### Live authorization evidence

A read-only catalog inspection of the linked Supabase project found:

- The public function `is_meei_admin()` is SECURITY INVOKER, STABLE, and uses an empty search_path. It returns true only when the verified JWT `app_metadata.meei_role` claim equals the single generic value `admin`.
- The public SECURITY DEFINER function `review_post_report(uuid, text, text)` uses fixed `search_path = public, pg_temp`, rejects unauthenticated callers, and requires that same generic `app_metadata.meei_role = 'admin'` claim before changing a pending report. It records `auth.uid()` as reviewer and stamps the review time.
- The only live RLS policy found by the targeted admin-policy catalog query is `post_reports_admin_read`, granting SELECT to authenticated callers for whom `is_meei_admin()` is true.
- The reviewed branch's `supabase_post_reports_admin_queue_setup.sql` documents that the claim must be assigned/removed only through a trusted server using the Supabase Admin API; it must never be placed in client-editable `user_metadata`.

### Security conclusion and product-role gap

- The currently observed report-moderation authorization is a single generic administrator role. It does not distinguish Country Admin from India Main Admin and does not enforce country-scoped administrative authority.
- A generic `admin` claim must not be interpreted as Main Admin, Country Admin, or permission to access Creator Center salary, Beans, payout, verification, or subscription controls.
- Before any Admin Panel or Creator Center administrative actions are implemented, define a protected role-and-scope model that distinguishes at minimum India Main Admin and Country Admin, verifies country scope server-side for every target creator, and records append-only audit events.
- Country scope must come from trusted creator/account data and protected role assignment, not a client-supplied country code or user-editable metadata.
- Existing report moderation should not be broadened or repurposed as a general admin authorization layer without a separately reviewed migration and regression tests.

### Verification limits and non-actions

- This was a read-only inspection of function definitions and RLS policies matching admin-related authorization in the live catalog.
- No roles/claims were assigned, removed, or changed. No policy, function, table, grant, row, or production setting was modified.
- No attempt was made to impersonate an administrator or access report contents.
- This finding does not prove that no external dashboard or trusted Edge Function has additional controls; those paths require separate source and deployment review.
