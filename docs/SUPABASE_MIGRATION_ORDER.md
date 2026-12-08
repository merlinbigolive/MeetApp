# MEEi Supabase migration order and safety

This runbook records the required ordering for the follow/block RPC hardening and the shared rate-limit helper. It is intentionally limited to these related migrations; it is **not** a complete ordering of every SQL file in the repository.

## Before applying anything

- Use a disposable or staging Supabase project first.
- Confirm the base schema and feature tables referenced by each script already exist.
- Keep the Supabase `service_role` key and database credentials out of the mobile app and Expo public variables.
- Do not apply this sequence to production until the staging checks below pass and the project owner explicitly approves it.
- These scripts are proposed repository files; a successful GitHub CI run does not mean they have been applied to Supabase.

## Follow requests and global blocking

Install the base `schema.sql` first. The private-follow setup also expects the profile/follow tables. The global-block setup additionally expects the messaging and Live foundations named in its own header.

Then apply the follow/block hardening in this order:

1. `supabase_private_follow_requests_setup.sql`
2. `supabase_global_account_blocking_setup.sql`
3. `supabase_follow_rpc_global_blocking_hardening.sql`
4. `supabase_private_follow_approval_hardening.sql`
5. `supabase_follow_requests_and_blocked_accounts_rpc_hardening.sql`

The fifth script is the final definition of `request_profile_follow`, `respond_to_follow_request`, `block_user`, and `unblock_user`. Do not rerun an earlier script that redefines these RPCs after it: doing so can replace the shared account-pair transaction locks with weaker implementations.

The final script also removes known permissive direct-insert policies and revokes direct client INSERT/UPDATE on `public.follows`. Preserve the intended own-row unfollow DELETE policy.

## Shared rate-limit helper and messaging / Live PK guards

First install the base schema and the feature foundations required by the scripts:

- `supabase_messaging_setup.sql` creates the messaging tables.
- `supabase_voice_messages_setup.sql` adds voice-message metadata and the private `usay-chat-audio` bucket.
- `supabase_global_account_blocking_setup.sql` defines `public.is_blocked_for_current_user(uuid)`.
- `supabase_live_discovery_setup.sql` provides the Live session foundation required by the LiveKit room and Live PK schema.
- `supabase_meei_livekit_room_setup.sql` adds the server-generated LiveKit room mapping.

The Live PK core also depends on the private rate-limit helper, so it is **not** part of the pre-rate-limit foundation stage. Install it at step 6 below, after the initial helper and the messaging/conversation guards exist.

After those base and feature foundations, apply the shared rate-limit scripts in this exact order:

1. `supabase_meei_live_chat_rate_limit_hardening.sql` — creates the private rate-limit table and initial helper.
2. `supabase_meei_livekit_action_rate_limits.sql` — extends the shared action allowlist/helper.
3. `supabase_meei_profile_video_search_rate_limits.sql` — installs profile/video search callers using the helper and block check.
4. `supabase_meei_messaging_send_guard.sql` — requires messaging tables, voice columns/bucket, global-block helper, and the shared rate-limit helper.
5. `supabase_meei_conversation_creation_guard.sql` — adds the conversation trigger and redefines the shared helper/constraint again.
6. `supabase_meei_live_pk_battle_core.sql` — creates Live PK schema/RPCs and its public rate-limit wrapper; apply after the Live session foundation and after the private helper exists.
7. `supabase_meei_live_pk_rate_limits.sql` — reasserts the public wrapper's supported action limits.
8. `supabase_meei_rate_limit_action_allowlist_fix.sql` — **must be last**; synchronizes the private table CHECK constraint and private helper with every supported wrapper action.

Several intermediate scripts intentionally redefine `private.consume_user_rate_limit(text, integer, integer)`, the public rate-limit wrapper, and/or `private.meei_user_rate_limits_action_key_check` with different action sets. Never apply one of those older definitions after step 8. If any such migration must be rerun later, rerun step 8 last and repeat the validation. If the Live PK core was already installed during an earlier deployment, do not apply it twice unnecessarily; still preserve the final allowlist synchronization as the last migration whenever an earlier helper/constraint definition is rerun.

## Validation gates before production

1. Run the repository's static Node regression tests and isolated PostgreSQL integration suite on the exact branch commit. The numeric Public User ID integration test creates its own temporary local database and verifies allocation, permanent reservations, direct-write denial, cooldown enforcement, and concurrent claims.
2. In a disposable/staging Supabase project, apply the ordered scripts and verify there are no SQL errors.
3. Use two distinct real test accounts to verify follow requests, approval, block/unblock, symmetric block behavior, direct INSERT/UPDATE denial, RLS visibility, and account-pair concurrency.
4. Verify rate-limit actions from each feature wrapper are accepted by both the private helper and table CHECK constraint; verify unsupported actions and unauthenticated calls fail closed.
5. Inspect the deployed function definitions, search paths, EXECUTE grants, RLS policies, and migration history after application.
6. Only after all checks pass, request explicit owner approval before any production migration or PR merge.

## What CI does and does not prove

The GitHub workflow runs the follow/block integration fixture against an isolated PostgreSQL 16 service, including RLS-role simulation and concurrency cases. This is useful database integration coverage, but it is not a real Supabase Auth/staging test with two provisioned accounts. CI success also does not apply SQL to any Supabase project.

## Numeric Public User ID foundation

After `schema.sql` and `supabase_profile_access_privilege_hardening.sql` have been installed, the repository-only `supabase_meei_public_user_id_setup.sql` script may be tested in a disposable Supabase project. It adds and backfills the public six-digit ID, creates the private permanent reservation registry and original-ID record, installs the before-insert allocator, and exposes an authenticated free-change RPC with a six-month cooldown.

Do not apply this script to production without explicit owner approval. It has not been applied to any Supabase project. Before enabling the feature, verify automatic assignment for new accounts, safe backfill for existing accounts, collision handling, cross-account reservation denial, permanent retention after account deletion, direct-column write denial, RLS/private-schema isolation, and concurrent change attempts.

The current script deliberately does not deduct SVIP Points or implement SVIP reset. Those actions remain blocked until the authoritative SVIP Points ledger and active-entitlement source exist; do not infer a balance from the client. The approved 50-point SVIP ID-change/reset behavior must be integrated atomically with that ledger before the complete feature is exposed.

## Profile follow-count privacy hardening

The initial `supabase_profile_counts_setup.sql` is a foundation only: its private-profile visibility predicate accepts any matching follow row and its aggregate counts do not filter to accepted relationships. Do not leave that initial function as the final definition.

After the base `profiles` and `follows` tables exist, install the foundations in this order:

1. `supabase_private_follow_requests_setup.sql` — establishes accepted/pending follow status semantics.
2. `supabase_global_account_blocking_setup.sql` — defines the symmetric block helper.
3. `supabase_profile_counts_setup.sql` — creates the initial authenticated aggregate RPC if it is not already present.
4. `supabase_profile_follow_counts_privacy_hardening.sql` — final RPC definition; requires accepted follow status for private profiles, filters both aggregate counts to accepted relationships, suppresses counts across symmetric blocks, and limits EXECUTE to authenticated users.

If the initial counts RPC already exists, step 3 may be skipped; step 4 must still be applied last. Do not rerun the initial counts setup after the privacy hardening migration, because it would replace the stricter function with the weaker definition. The static regression checks in `tests/profileFollowCountsPrivacy.test.cjs` verify these SQL invariants and the documented dependency order; staging tests with two real Supabase accounts are still required.

This sequence is repository guidance only. No Supabase project was modified by this review; obtain separate explicit approval before production changes.


## Profile likes-count privacy hardening

The repository-only `supabase_profile_likes_count_privacy_hardening.sql`
migration defines the final authenticated likes-count RPC. It must run after
the base `profiles`, `follows`, `posts`, and `post_likes` tables exist,
after `supabase_private_follow_requests_setup.sql` establishes accepted
follow status, and after `supabase_global_account_blocking_setup.sql`
defines the symmetric block helper.

The RPC suppresses the aggregate across blocks and counts likes only on posts
the current viewer may read: the owner's own posts, public posts on public
profiles, and followers-only posts when the viewer has an accepted follow.
Pending requests and private posts never contribute to a visitor's aggregate.

- Apply and test in a disposable/staging project only.
- Verify owner, public non-follower, pending requester, accepted follower,
  private-post, followers-only-post, and both-direction block cases.
- Regression coverage lives in `tests/profileLikesCountPrivacy.test.cjs`.
- Do not apply to production without separate explicit owner approval.

## Profile social links

The optional Facebook, Instagram, Snapchat, YouTube, TikTok, X, and Twitch profile fields are proposed in
`supabase_profile_social_links_migration.sql`. This migration only adds nullable URL
columns and length checks to `public.profiles`; it does not change existing profile
values or public/private profile RLS rules.

- Apply only after the base `profiles` table exists.
- Test in a disposable/staging Supabase project first.
- The mobile app has a compatibility fallback: until these columns exist, it loads
  the legacy profile fields and omits social-link writes rather than failing profile
  loading or saving.
- Do not apply to production without separate explicit owner approval.

## Profile media four-slot gallery

The original `supabase_media_setup.sql` defines `profile_media.position` as 0–2,
while the approved Profile UI and client gallery logic support four items at
positions 0–3. The repository-only
`supabase_profile_media_four_slot_gallery_migration.sql` replaces that check
constraint with the 0–3 range. Apply it only after `supabase_media_setup.sql`
in a disposable/staging project, verify all four slots can be inserted and
removed under owner RLS, and obtain separate explicit approval before any
production application. This migration does not increase Storage upload
limits; the `usay-media` bucket remains capped at 50 MB until a separately
tested upload/storage design is approved.

The similarly named `supabase_profile_media_four_slots_migration.sql` is a duplicate variant retained in the repository. Use only the documented and statically tested `supabase_profile_media_four_slot_gallery_migration.sql` in the staging runbook; do not apply both variants as separate rollout steps.


## Profile media owner-path hardening

The repository-only `supabase_profile_media_owner_path_hardening.sql` migration
replaces the profile-media INSERT and UPDATE RLS policies so every new or
updated `profile_media.storage_path` must be inside the authenticated owner's
folder and its second path segment must match the row's `kind`. This prevents
a modified client from attaching a different account's Storage object to an
otherwise owner-scoped profile row.

- Apply only after `supabase_media_setup.sql` and
  `supabase_profile_access_privilege_hardening.sql` in a disposable/staging
  project.
- Verify valid owner paths work for avatar/cover/post and mismatched owner or
  kind paths are rejected for both INSERT and UPDATE.
- This does not change the Profile UI, storage bucket size, or upload limits.
- It is not applied to production; separate explicit owner approval is required.

## Profile media privacy policy dependency

The profile-media visibility policies in `supabase_media_setup.sql` are only the
initial table/storage foundation. Do **not** treat that script alone as a
production-ready private-profile access policy: its initial read predicates
accept any matching follow row.

After `supabase_media_setup.sql` has created `profile_media` and the
`usay-media` bucket, apply `supabase_private_follow_requests_setup.sql`.
That script replaces both `profile_media_read_visible` and
`usay_media_read_visible` so private-profile media requires
`f.status = 'accepted'`; a pending request must not grant a signed-media read.
Then apply `supabase_global_account_blocking_setup.sql` so its restrictive
profile-media policy also denies access across a block in either direction.

Keep this dependency explicit when preparing a staging migration plan. The
owner-path hardening migration is an additional INSERT/UPDATE boundary; it
does not replace the accepted-follower read policy. Regression coverage lives
in `tests/profileMediaPrivacyPolicy.test.cjs`.

Do not apply any of these proposed migrations to production without separate
explicit owner approval.

## Global-block enforcement for profile Storage objects

The global-block setup adds a restrictive policy to `public.profile_media`,
but that does not automatically constrain reads from `storage.objects`.
Because Storage read policies can independently authorize an object, apply
`supabase_profile_media_storage_blocking_hardening.sql` after
`supabase_global_account_blocking_setup.sql` and after the private
`usay-media` bucket exists.

This additional restrictive SELECT policy checks the owner UUID in the
Storage object's first folder segment against `public.profiles`. It permits
the owner to read their own objects and denies reads when either account has
blocked the other. It is scoped to `usay-media`; other Storage buckets are
not restricted by this policy.

- Validate in staging with two accounts: unblocked public-profile access,
  accepted-follower access, owner access, and both directions of block.
- Confirm pending follow requests still cannot read private-profile media.
- Confirm unrelated Storage buckets continue to work.
- Regression coverage lives in `tests/profileMediaStorageBlockMigration.test.cjs`.
- This migration is repository-only and requires separate explicit approval
  before production application.

## Legacy profile-media ownership migration warning

The repository also contains the older
`supabase_profile_media_ownership_hardening.sql` script. It checks that the
Storage path starts with the authenticated owner's UUID, but it does **not**
enforce that the second path segment matches the `profile_media.kind`.

Use `supabase_profile_media_owner_path_hardening.sql` as the canonical,
stricter owner-path policy for a fresh staging setup. Do not apply the older
`supabase_profile_media_ownership_hardening.sql` after it: the older script
replaces the INSERT/UPDATE policies and would weaken the kind-folder check.
If the older script was already applied in a test project, apply the canonical
owner-path migration afterward and verify avatar, cover, and post paths plus
cross-owner and wrong-kind rejection. Neither script has been applied to
production by this audit.
