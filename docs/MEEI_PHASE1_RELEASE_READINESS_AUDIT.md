# MEEi Phase 1 Release Readiness Audit

**Branch:** `feature/meei-profile-creator-center-studio-20261207`  
**PR:** #42 (Draft; do not merge without explicit approval)  
**Audit date:** 8 December 2026  
**Status:** In progress. This document is a blocker register, not a completion certificate.

## Approved Phase 1 navigation

**Feed | Search | Live | + | Games | IM | Profile**

The seven-position navigation is preserved. Live remains visible but is gated as Coming Soon. The Create menu's Go Live action is also gated. Creator Center and Creator Studio entries are hidden from Profile Settings until Phase 2.

## Verified code observations

### Profile
- Supabase-backed profile load/edit and social-link mapping are present.
- Public-profile follow/request and Message actions are wired to backend operations.
- Profile content separates long-form video posts from photo/Reel content.
- The shared profile presentation component currently accepts only `statsFans` and `statsFollowing` and renders exactly those two metrics. The `likesCount` value is loaded elsewhere but is not part of this shared stats row.
- Beans and Diamonds are not displayed from an authoritative wallet/ledger source in the reviewed profile component; do not substitute client-side or placeholder balances.
- The reviewed shared profile component has no subscription CTA or entitlement prop, and the app-level profile code search found no wired subscription presentation. Creator subscription entitlement therefore remains unimplemented/unverified in this path; do not show a purchase action without an approved server-authoritative entitlement and purchase flow.
- The shared Profile component declares a `profileTheme` prop but defaults it to `white`; neither own-profile nor public-profile call site supplies a saved theme. Only the Public User ID text colour consults that prop. Premium Snake Green, Purple, and VIP profile-theme presentation/entitlement are therefore not wired in this Profile path.
- Profile follow/follower counts are fetched from the `follows` table using exact-count queries. Public-profile counts also use the `get_profile_follow_counts` RPC; its SQL definition, grants, and RLS behavior still need separate migration/security review.
- Profile media is loaded from `profile_media` and signed URLs are created from the `usay-media` bucket. Verify that storage policies prevent cross-user writes/deletes and that signed URLs are only issued after the app's privacy/follow checks; Android tests are still required.
- The live Profile screen uses a full-device-width, horizontally paged top media gallery. The client caps that gallery at four cover items; the repository-only database constraint migration is still staging-only.
- The Profile Videos tab renders a 16:9 player row and the Create picker requests a 15-minute maximum for the Videos category. The reviewed selection path checks duration when metadata is supplied but does not validate that the selected video itself is landscape 16:9; portrait/square media can therefore enter the Videos category and be letterboxed in the 16:9 row. Add explicit aspect-ratio validation and test it before release.
- The resumable uploader uses bounded 6 MiB TUS chunks for files above that threshold, but the caller does not pass its available byte-progress callback; the UI only displays a generic upload spinner. True transfer progress remains unimplemented.
- Media upload implementation currently enforces a 50 MB cap. Android device upload/playback tests are still required; the requested 720p/100 MB and 1080p/200 MB limits remain blocked on Storage configuration, resumable-upload staging tests, and separate approval.
- Do not claim the Profile is complete until the remaining profile requirements and device tests pass.

### Feed
- Feed currently queries public rows from `posts` and renders photos/videos with likes, comments, reactions, save, report, and follow actions.
- Landscape and portrait ad placements are not present in the reviewed feed component.
- Ad inventory, targeting, consent, frequency limits, reporting, and delivery contracts remain undefined/unverified.

### Search
- People/creator discovery and public video/Reel search code are present.
- A dedicated Shorts experience and its required portrait-ad placement are not verified in the reviewed app route.

### Games
- Ludo and Chess currently render Coming Soon cards only.
- No server-authoritative matchmaking, Ludo dice/move validation, Chess legal-move validation, game-state persistence, or in-game text chat was found in the reviewed app implementation.
- Games are not release-ready.

### Inbox (IM)
- Text messaging, conversation list, unread counts, read receipts, realtime updates, and voice-message UI/backend calls are present in the reviewed app code.
- Messaging depends on the correct ordered SQL migrations, RLS policies, voice-storage policies, push Edge Function/webhook configuration, and Android notification/audio testing.
- End-to-end two-account and blocked-user tests remain required.

### Create (+)
- Photo and video publishing code is present.
- Current picker supports long-form Videos up to 15 minutes and Reels up to 60 seconds.
- Current app and `usay-media` bucket setup both enforce 50 MB; the approved higher upload targets (720p up to 100 MB / 1080p up to 200 MB) are not implemented.
- Normal photo post creation is present; text-only post creation is not verified.
- Go Live is gated for Phase 2.

## Release blockers

1. Complete Profile audit: gallery/edit/delete/privacy/social links, profile counts, subscription visibility, wallet-backed Beans/Diamonds, and account/session race cases.
2. Resolve the media policy and implementation mismatch: 100 MB / 200 MB resolution-based limits require tested resumable uploads and an approved Storage bucket configuration. Do not apply any production SQL/configuration without separate explicit approval.
3. Implement and test Feed ad placements for landscape and portrait formats using an approved, secure ad-delivery contract.
4. Verify Search and the dedicated Shorts experience, including portrait-ad placement and exact content-category rules.
5. Implement real server-authoritative Ludo and Chess, including matchmaking, game rules, state validation, reconnects, and text chat.
6. Complete Inbox migration-order review, RLS/security tests, two-account Android testing, voice-message cleanup/retry behavior, and push notification verification.
7. Complete Create flow tests for photo, Reel, long-form video, visibility, upload interruption/retry, and post metadata consistency.
8. Run full Android APK build and physical-device smoke tests for the Phase 1 flows.
9. Complete account deletion/retention, privacy, safety/reporting, legal policy, and Play Store readiness checks.

## Safety and change boundaries

- No production Supabase schema, policy, grant, storage bucket, data, RPC, Edge Function, or secret was changed by this audit.
- No APK build or physical Android device test is claimed here.
- The Live/Creator Center/Creator Studio modules remain deferred to Phase 2.
- Do not merge PR #42 or publish until every Phase 1 blocker is resolved, the required checks pass, and the product owner explicitly approves.

### Profile media follow-up security review (8 December 2026)
- The base `supabase_media_setup.sql` read policies permit matching follow rows without checking `status = 'accepted'`. The later `supabase_private_follow_requests_setup.sql` replaces both profile-media and Storage read policies with accepted-follower checks. The staging migration order must include that follow-request migration; do not deploy the base media setup alone as the final privacy policy.
- The global-block migration adds a restrictive SELECT policy to `public.profile_media`, but the reviewed version did not add a corresponding restrictive boundary to `storage.objects`. Storage object access can be independently allowed by the bucket's permissive read policies. Added repository-only `supabase_profile_media_storage_blocking_hardening.sql` to enforce the block check at the private `usay-media` object-read boundary. Added static regression coverage in `tests/profileMediaStorageBlockMigration.test.cjs`. This migration depends on the global-block helper and the private bucket foundation; it is not applied to any Supabase project.
- Profile and post media preview URLs are currently created with a 60-minute signed-URL lifetime in the reviewed app paths. A signed URL already issued to a viewer is a bearer URL and is not revoked immediately when a follow is removed or either account blocks the other. This is a remaining privacy-revocation limitation: evaluate a shorter signed-URL lifetime or an authenticated media proxy before release, and test cached/open media across unfollow and block events. No expiry behavior was changed in this audit.
- The upload and deletion paths re-check the active owner before mutation; media replacement uses compare-and-swap against the previously observed storage path; deletion removes the owner-scoped metadata row before attempting Storage cleanup. These are useful safeguards but do not replace the required two-account staging and Android tests.
