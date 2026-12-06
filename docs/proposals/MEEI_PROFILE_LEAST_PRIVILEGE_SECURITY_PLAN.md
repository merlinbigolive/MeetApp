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
