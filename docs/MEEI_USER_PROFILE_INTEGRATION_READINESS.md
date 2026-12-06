# MEEi User Profile Integration — Readiness Notes

## Locked profile requirements

- Standard User Profile only; do not reuse the Espresso Gold Creator Profile / Creator Center screen.
- Preserve the existing Profile editor and its working account, country, privacy, activity, media, post, block/report, and settings flows.
- Profile social links, in display order: Facebook, Instagram, Snapchat, YouTube, TikTok, X.
- Do not include Email as a social link.
- Keep Creator Center, opening screen, Google Login, and their existing UI/behavior unchanged.
- No production database changes or migrations without separate explicit approval.

## Verified branch findings

- The active app still renders the legacy inline Profile flow in `App.tsx`; the standalone `src/screens/UserProfileScreen.tsx` is not connected to the active route.
- The standalone screen is a presentation prototype. It does not replace the current cloud profile editor, media-management flow, or real follow/message backend actions.
- The prototype now accepts and displays all six approved social-link labels (commit `7149222c24bb06f6c25926778ed738c7eb3de0db`).
- Existing cloud profile load/save in `App.tsx` currently reads/writes display name, username, bio, website, occupation, account/business details, privacy, country, and activity status. It does not read/write the six social URLs.
- The live `public.profiles` schema currently has no dedicated columns for those six social URLs.
- The live `profile_media.position` constraint is 0–2 and the current cover gallery is capped at 3 items. Do not silently change this limit during integration.
- Current profile media uses signed URLs from the `usay-media` bucket. Preserve the existing storage and authorization flow.

## Security and data-model gate

The live profiles table is protected by authenticated SELECT policies that allow the owner, public profiles, or accepted followers to read profile rows (with global-block filtering). Column-level grants are broad for existing profile columns. Before adding social URLs to the same row, review whether that visibility model is appropriate for every URL and whether private-profile semantics are preserved.

Do not add social fields to the client query/save payload until the schema and column-level access model have been reviewed and approved. A separate social-links relation with explicit owner-write and profile-visibility read policies may be safer than simply adding six columns, but it requires a complete policy review and integration test.

## Next implementation sequence

1. Map the active Profile route and all existing edit/media/privacy/block/report actions in `App.tsx`.
2. Design the smallest additive adapter that renders the approved standard profile without removing existing behavior.
3. Prepare a standalone SQL proposal and RLS/privilege test matrix for the six social URLs and public User ID; do not execute it.
4. Integrate only after schema approval; preserve existing profile data and media storage.
5. Run TypeScript checks, relevant automated checks, Android build, and on-device regression tests before calling the profile complete.

## Verification status

- Branch-only prototype update: committed.
- Active app route integration: not done.
- Social URL persistence: blocked pending schema and access-policy approval.
- Production database: unchanged.
- PR: keep Draft/Open; do not merge without explicit authorization.

## Additional prototype audit (follow-up)

- The prototype uses `media.slice(0, 3)`, matching the PR #40 frozen three-item gallery cap; retain three unless a later approved spec changes it.
- Top carousel media is rendered with React Native `Image` regardless of media type. Video autoplay/playback is not implemented.
- The VIDEOS tab displays static thumbnail images and text metadata, not playable 16:9 video items.
- Follow changes local component state optimistically and invokes an optional callback; the prototype itself does not verify a successful server follow operation.
- The prototype has no owner-only Edit Profile or Change ID action. Its `userId` prop is a plain display string, not a verified six-digit Public User ID lookup.
- Beans and Diamonds default to zero-valued props; no authoritative ledger source is connected. Do not display these as real balances until a trusted backend source exists.
- Social labels are conditional on non-empty values, but they are plain text and no URL-opening behavior is wired.
- These gaps mean the standalone screen remains a UI prototype and must not be routed into production as a completed profile.

## Frozen-spec cross-check

The PR #40 body contains a separate PRODUCT v6 social set/order (Instagram, TikTok, YouTube, Facebook, X, Email) and explicitly excludes Snapchat. The user's latest direct instruction for the standard User Profile is Facebook, Instagram, Snapchat, YouTube, TikTok, X, with Email excluded. Keep these scopes separate: do not alter the frozen PRODUCT v6 / Creator Center kit; apply the user's six-link set only to the standard User Profile once its active integration is approved.


## Active-route integration map — follow-up audit

- The active self-profile and public-profile views are both rendered inline in `App.tsx`; the self-profile branch is around the existing profile media/header section, while the public-profile branch is a separate selected-profile view. A future integration must handle both modes explicitly rather than routing every visitor through an owner-only screen.
- Existing owner actions include Edit Profile, avatar/cover/post media selection and removal, profile settings, blocked accounts, legal/policies, and Creator Center entry. Keep these handlers and their current authorization assumptions intact while replacing only the presentation pieces that are explicitly approved.
- Existing cover media is managed through `profile_media` and the `usay-media` storage bucket. Keep the current three-position limit and existing signed-URL/storage flow; do not migrate or rewrite media objects as part of a UI integration.
- Existing published content is loaded into separate own-profile and other-profile collections. Both views currently expose POSTS/VIDEOS controls and use horizontal `PublishedPostTile` lists. A future standard-profile renderer must preserve correct owner/public data source selection and must not silently turn static thumbnails into playable video claims.
- Follow and chat operations already have app-level handlers in `App.tsx`; wire profile buttons to those verified handlers rather than using the prototype's optimistic local-only toggle or placeholder alert actions.
- The profile Settings action currently opens a native action sheet with message notification sound, appearance, Creator Center, Blocked Accounts, Policies & Terms, and Sign out. Preserve this native settings presentation and existing items. The Sign out action now asks for confirmation before calling Supabase Auth `signOut()` and reports errors. Do not duplicate it in Creator Center or add a new navigation tab.
- The standalone `UserProfileScreen.tsx` remains disconnected from the active route. It must not be treated as a completed replacement: it lacks integration with the existing editor/media/settings flows, real follow/chat handlers, playable video presentation, and authoritative Beans/Diamonds/Public ID data.
- Safe integration boundary: first build a typed, read-only view-model adapter from the already-loaded profile/media/post/follow state; then wire existing app callbacks. Do not add social URL reads/writes, public-ID mutations, new RLS, or financial balance queries until their backend contracts are approved and tested.

## Logout confirmation follow-up

- Commit `67ffdf987008fd5f852973f65255931085d1f34d` updates the existing Profile Settings action sheet's Sign out item with a confirmation prompt, Cancel action, Supabase sign-out error handling, and a safe unavailable-auth message.
- The commit is branch-only. It has not been merged and no Android/device test or successful CI run was established for this specific commit at audit time.

## Read-only Public User ID and active data-contract audit — 2026-12-07

- Re-checked the live Supabase catalog for candidate Public User ID relations, views, columns, and routines in the `public` and `private` schemas. No matching ID-specific object names or candidate columns (such as public ID, user code, profile code, custom ID, or numeric ID) were returned by the catalog filters.
- This confirms that the six-digit ID foundation is not currently discoverable as a live Supabase data contract in this project. Do not query or display an assumed ID field, and do not create or deploy ID schema as part of this integration without separate approval.
- The active `App.tsx` `PublicProfile` type currently contains the UUID `id`, username, display name, bio, profession, website/activity/privacy, and account/business fields. It does not include a six-digit Public User ID or the six social URLs.
- The public-profile loader reads `profile_media`, `posts`, `get_profile_follow_counts`, and `get_profile_likes_count`; it signs media URLs from `usay-media`. Private-profile content is withheld unless the viewer is an accepted follower. Preserve this guard when building the adapter.
- The active visitor screen's Follow action uses `toggleFollow`, which calls `request_profile_follow` for new requests and the existing `follows` relation to cancel an existing/pending relationship. The Message action should continue to use `openChat`, which checks the signed-in session and creates/reuses the conversation pair.
- The current owner and visitor profile routes are distinct inline components (`Profile` and `OtherProfileScreen`) selected through `selectedProfile`. An adapter must expose an explicit owner/visitor mode and must not leak owner-only edit/media/settings actions into visitor mode.
- This was a read-only audit. No SQL schema, policy, grant, storage, data, or production app UI changes were made. No new Android build or device test was run.

## Typed adapter foundation — branch-only, not routed

- Added `src/profile/standardProfileAdapter.ts` (commit `6de11f1c566b5a03a806f3ebfdf91d7c6e5f6003`) as a pure, read-only mapping layer for the current profile contract.
- It models explicit owner/visitor mode, the existing three-item media cap, private-profile lock behavior, and the already available follow relationship state.
- It deliberately returns Public User ID, six social URLs, Beans, Diamonds, subscription state, Videos-tab entitlement, and birthday-marquee entitlement as unavailable/disabled. It does not fabricate zeros or infer paid/verified status.
- It makes no Supabase calls and is not connected to either active Profile route. Existing Profile UI, Creator Center, opening screen, Google Login, and logout behavior are unchanged.
- The repository currently has no configured unit-test runner in `package.json`; the available project check is `npm run typecheck`. No GitHub Actions run was returned for this adapter commit, so its TypeScript compilation is not yet CI-verified.
- Next gate: verify the adapter against the exact active `App.tsx` state types and existing route props, then add/run the appropriate regression checks before any UI wiring. Do not merge or deploy based on this adapter alone.

## CI validation update — 2026-12-07

The latest branch head at the time of verification was `169f5448fe70faef3c6ec47d40632b6bd6140fbb`, which includes the typed adapter commit and the preceding profile audit documentation.

- GitHub Actions TypeScript Check: **passed** on push (run #507) and pull request (run #508).
- GitHub Actions Dependency Security Audit: **passed** on pull request (run #39).
- These checks establish successful repository TypeScript compilation and the configured npm dependency audit for that branch head. They do not establish Android APK build success, device behavior, Supabase production policy correctness, or full profile integration.
- No profile UI routing or production database change was included in this validation.
