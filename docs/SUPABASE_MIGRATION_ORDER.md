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
7. `supabase_meei_live_pk_1v1_duration_update.sql` — expands the 1V1 duration allowlist to 3/5/10/15 in both the table constraint and server-side invitation RPC. Apply after the PK core. It preserves the service-role-only execution boundary.
8. `supabase_meei_live_pk_rate_limits.sql` — reasserts the public wrapper's supported action limits.
9. `supabase_meei_rate_limit_action_allowlist_fix.sql` — **must be last**; synchronizes the private table CHECK constraint and private helper with every supported wrapper action, including Official PK scheduling.

Several intermediate scripts intentionally redefine `private.consume_user_rate_limit(text, integer, integer)`, the public rate-limit wrapper, and/or `private.meei_user_rate_limits_action_key_check` with different action sets. Never apply one of those older definitions after step 9. If any such migration must be rerun later, rerun step 9 last and repeat the validation. If the Live PK core was already installed during an earlier deployment, do not apply it twice unnecessarily; still preserve the final allowlist synchronization as the last migration whenever an earlier helper/constraint definition is rerun.

## Validation gates before production

1. Run the repository's static Node regression tests and isolated PostgreSQL integration suite on the exact branch commit.
2. In a disposable/staging Supabase project, apply the ordered scripts and verify there are no SQL errors.
3. Use two distinct real test accounts to verify follow requests, approval, block/unblock, symmetric block behavior, direct INSERT/UPDATE denial, RLS visibility, and account-pair concurrency.
4. Verify rate-limit actions from each feature wrapper are accepted by both the private helper and table CHECK constraint; verify unsupported actions and unauthenticated calls fail closed.
5. Inspect the deployed function definitions, search paths, EXECUTE grants, RLS policies, and migration history after application.
6. Only after all checks pass, request explicit owner approval before any production migration or PR merge.

## What CI does and does not prove

The GitHub workflow runs the follow/block integration fixture against an isolated PostgreSQL 16 service, including RLS-role simulation and concurrency cases. This is useful database integration coverage, but it is not a real Supabase Auth/staging test with two provisioned accounts. CI success also does not apply SQL to any Supabase project.


## Isolated long-form profile videos

The long-form profile video feature has its own proposed schema and upload-intent Edge Function. The approved maximums are 720p: 100 MiB (104,857,600 bytes) and 1080p: 200 MiB (209,715,200 bytes), both up to 15 minutes. The private Storage bucket's overall `file_size_limit` is 209715200 bytes; a trusted media worker must additionally enforce the 100 MiB cap for verified videos up to 720 pixels high and the 200 MiB cap for verified videos above 720 and up to 1080 pixels high.

Apply `supabase_long_form_profile_videos_setup.sql` only after `schema.sql`, `supabase_media_setup.sql`, and `supabase_global_account_blocking_setup.sql` (the latter provides `public.is_blocked_for_current_user(uuid)`). This creates a dedicated `long_form_videos` table, private bucket, and server-side upload-intent rate limiter. It does not alter the existing `usay-media` gallery bucket or Posts/Reels schema.

Deploy `supabase/functions/long-form-video-upload-intent` only after the migration is staged and the Storage bucket size cap matches the configured `MEEI_LONG_VIDEO_MAX_BYTES=209715200`. Keep `MEEI_LONG_VIDEO_UPLOADS_ENABLED` unset/false until that validation is complete. The endpoint accepts metadata and issues a short-lived signed upload token; it does not trust client-supplied duration or dimensions.

**Not implemented yet:** media-byte probing, codec validation, verified 720p/1080p tier-specific size checks, 15-minute/landscape verification by a trusted worker, transcoding, thumbnail generation, ready-state finalization, authorized playback URL issuance, and retryable orphan cleanup. Until those are implemented and tested, uploads cannot become playable and the profile VIDEOS tab must remain a placeholder. Do not enable the feature or mark any row `ready` manually.

The initial upload-intent throttle is 3 requests per account per 10 minutes. Playback URL issuance is separately throttled to 60 requests per account per 10 minutes. Revisit both limits with abuse/cost testing before launch. No migration is applied to a live Supabase project by this repository change.


## Initial Public User ID assignment

Apply `supabase_public_user_id_initial_assignment.sql` only after the base `schema.sql` has created `public.profiles`. It creates a private reservation registry, assigns every existing profile a unique six-digit numeric ID (100000–999999, excluding 123456), and assigns the same format to newly inserted profiles. The original numeric ID remains reserved even if the account is later deleted.

The migration also blocks direct client-side edits to either Public User ID column. It is a foundation only: Premium custom-ID selection/changes, entitlement checks, purchase verification, expiry/reversion, and the ID-change audit workflow are deliberately not implemented. Those require separate trusted server-side workflows and tests. Do not show an enabled Change ID action or expose editable ID controls until this migration has been staged and the required workflow has been approved and tested.

Validate backfill uniqueness, concurrent profile creation, permanent reservation after account deletion, and rejection of direct ID-column updates in a disposable Supabase project. This repository migration has not been applied to any live Supabase project; production application requires explicit owner approval.


## Independent Live PK request preferences

Apply `supabase_meei_live_pk_request_preferences.sql` after `supabase_meei_privacy_settings_setup.sql`. It adds separate account-scoped ON/OFF fields for incoming 1V1 and Official PK requests. Both default to ON to preserve existing incoming 1V1 behaviour. The LiveKit control Edge Function checks the recipient's 1V1 preference before creating an invitation and checks the accepting creator's preference before accepting. Outgoing requests are not blocked by either preference.

The Official PK preference is stored and editable independently. The current PR branch adds a separate Official PK scheduling workflow that enforces this preference server-side when a request is created and when it is accepted. This migration has not been applied to production. Validate with two staging accounts that disabling 1V1 prevents new incoming 1V1 requests and acceptance, outgoing requests remain available, and disabling Official PK independently blocks new requests and acceptance. Do not apply to production without explicit owner approval.


## Official PK scheduled requests

Apply `supabase_meei_live_official_pk_scheduling.sql` only after all of these are installed in the target staging project:

1. `schema.sql`
2. Live session foundations and `supabase_meei_live_pk_battle_core.sql`
3. `supabase_meei_live_pk_1v1_duration_update.sql`
4. `supabase_meei_privacy_settings_setup.sql`
5. `supabase_meei_live_pk_request_preferences.sql`
6. `supabase_meei_live_official_pk_scheduling.sql`
7. `supabase_meei_live_pk_rate_limits.sql` (includes the Official PK action limits)
8. `supabase_meei_rate_limit_action_allowlist_fix.sql` (reapply as the final rate-limit allowlist definition)

The Official PK migration creates a separate scheduled-request record with a canonical `timestamptz`, validated sender IANA time-zone, exact 5/10/15/30-minute duration allowlist, recipient-only Accept/Reject, server-side preference/block checks, overlap checks, and a server-side start transition. Starting creates a normal active Live PK battle tagged as Official, so existing Live PK room joining, chat, moderation and countdown paths can be reused. The shared session-lock table prevents an Official PK from starting on sessions already locked by a 1V1 or another Official PK. Ending either underlying Live marks pending/accepted scheduled requests unavailable.

The LiveKit control Edge Function verifies that both creators are actually publishing video before request creation, acceptance and scheduled start; SQL rechecks account/session ownership, fresh Live heartbeats, preferences and request state. Official PK create/respond/start/inbox actions have independent rate limits. The 1V1 server RPC continues to allow only 3/5/10/15 minutes even though the shared battle table can store 30 minutes for Official PK.

This is a proposed migration and has **not** been applied to production. The current branch implementation is still awaiting CI verification and staging validation; it is not launch-ready. Test at least two staging accounts across different time zones, including preference OFF, block in either direction, stale/ended Live sessions, camera loss, overlapping requests, concurrent start attempts, 30-minute Official PK, and attempts to use 30 minutes through the 1V1 action. Confirm that the existing PK-state polling automatically connects both creators to the new Official PK battle after the scheduled start. Do not deploy the Edge Function or apply this migration to production without staging validation and explicit owner approval.

## Account privacy preferences

Apply `supabase_meei_privacy_settings_setup.sql` after `schema.sql` has created the base Auth-linked profile foundation. It creates a private, account-scoped row for the 12 Privacy-page preferences and exposes only two authenticated RPCs that derive the account from `auth.uid()`. Direct `anon` and `authenticated` table access is revoked; the mobile client must use the RPCs rather than query or update the table directly.

This migration provides cross-device preference storage only. It does **not** enforce visibility, stranger-message routing, Live PK rejection, recording permissions, or screenshot restrictions. Those controls remain incomplete until their respective server/API paths consume the preferences and receive feature-specific tests. The app must not describe them as enforced until then. Validate the RPCs with two separate staging accounts, including unauthenticated calls, unknown JSON keys, non-boolean values, partial updates, and cross-account isolation. Do not apply to production without explicit owner approval.


## Public profile social links

Apply `supabase_meei_profile_social_links_setup.sql` after `schema.sql` has created `public.profiles`. It adds optional public Facebook, Instagram, Snapchat, YouTube and X URLs. The existing profile SELECT/RLS rules continue to determine who can read a profile; authenticated clients receive column-level UPDATE only for these social URL fields, with owner-only access still enforced by the existing profile RLS policy. URLs are length-limited and must use HTTP(S).

If `supabase_profile_access_privilege_hardening.sql` is re-applied after this migration, its conditional grant block preserves the five owner-editable social URL columns. This is repository-only work: do not apply it to production without explicit owner approval. Validate that an owner can add/change/clear each link, a visitor can read only profiles permitted by existing RLS, a different account cannot update another user's links, and malformed/oversized URLs are rejected.


## Profile and public-feed unique video view counts

Apply `supabase_profile_post_view_counts_setup.sql` only after all of the following foundations and any later scripts that redefine the same engagement RPCs:

1. `schema.sql` — creates profiles, posts, and the core relationships.
2. `supabase_private_follow_requests_setup.sql` and the approved follow/block foundation.
3. `supabase_global_account_blocking_setup.sql` — provides `public.is_blocked_for_current_user(uuid)`; its own messaging and Live prerequisites must already be installed.
4. `supabase_search_discovery_setup.sql` — creates `post_likes`, `post_views`, and the unique `(post_id, viewer_id)` constraint.
5. `supabase_global_blocking_search_live_discovery_hardening.sql` — adds symmetric block filtering to public video search and view recording; apply after the search and global-block foundations exist.
6. `supabase_profile_post_engagement_setup.sql` and `supabase_live_viewer_and_post_engagement_privacy_hardening.sql`, if those scripts are part of the target project's migration history.

Install the rate-limited public video search definition (`supabase_meei_profile_video_search_rate_limits.sql`, step 3 in the shared rate-limit sequence above) only after the global-block search hardening. Its replacement RPC retains the symmetric block filter. Run `supabase_profile_post_view_counts_setup.sql` last among the profile-engagement definitions. It drops and recreates `get_profile_post_engagement(uuid[])` to add the `view_count` result column, and replaces `record_public_post_view(uuid)` with the final visibility and symmetric-block checks. Reapplying an older engagement or search-discovery script afterward can overwrite this final definition and remove the view-count/block protections; if an older script must be rerun, reapply this migration last.

The count is one row per signed-in viewer account per video. Replays update that row's timestamp but do not increase the count. Photos do not receive video view counts. The RPC only returns engagement for posts visible to the caller under the owner's public/follower visibility and block rules.

This migration is repository-only and has **not** been applied to the live Supabase project. Validate it in disposable staging with owner, public visitor, accepted follower, non-follower, private-profile visitor, and accounts blocked in either direction. Verify that unauthorized viewers cannot record or read counts, that one account replaying a video leaves the count unchanged, and that a second eligible account increments it once. Production application still requires explicit owner approval.
