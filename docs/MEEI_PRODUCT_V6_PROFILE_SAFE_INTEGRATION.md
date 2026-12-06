# MEEi PRODUCT v6 Profile Integration — Safe Integration Map

Status: active feature-branch integration; still draft and unverified. This document does not authorize UI redesign, production schema changes, payment activation, or data migration.

## Non-negotiable UI freeze
- Preserve PRODUCT v6 visual design exactly: layout, colors, typography, spacing, media presentation, animations, controls, and visual effects.
- Do not redesign either the existing MEEi Profile or PRODUCT v6 screen.
- Keep the profile cover gallery capped at three items for this integration.
- Do not replace, delete, or overwrite existing profile/account/media records.
- Keep PR #40 draft and unmerged until integration, security review, typecheck, and Android build verification pass.

## Existing MEEi Profile behavior that must remain
The current signed-in Profile is the inline `Profile` component in `App.tsx`. It already uses the app's Supabase-backed state and handlers for:
- authenticated profile identity and editable profile fields;
- profile avatar, cover and featured media upload/removal;
- existing profile media hydration and signed URLs;
- follow requests and accept/decline actions;
- follower, following, and likes counts;
- Settings, blocked accounts, appearance, notification sound, legal terms and sign-out;
- published Posts/Videos, likes and comments;
- About details and profile navigation.

Do not replace this with a display-only screen or disconnect these handlers.

## PRODUCT v6 component contracts
- `src/screens/CreatorProfileScreen.tsx` expects a `CreatorProfileData` object and an `onSaveProfile` callback.
- `src/screens/UserProfileScreen.tsx` is a separate blue MEEi-style profile presentation component with props for media, posts, videos, counts, follow/message and optional subscription CTA.
- The new Creator Profile component currently reads `INITIAL_ADMIN_SUBSCRIPTION_STATE` from local demo defaults. It does not yet load admin plan configuration or verified entitlements from a trusted backend.
- The Creator Profile component's local subscription selection intentionally does not activate a tier. Keep this fail-closed behavior until server-authorized payment verification exists.

## Creator Center / Profile subscription-holder panel
The user has specified an existing Creator Panel / Creator Center inside Profile. Preserve it and integrate it; do not create a duplicate or redesign it.

Required creator-facing read-only information includes:
- subscription status and validity;
- Beans balance and Beans/earnings history;
- live days and live hours;
- target/activity progress and Premium eligibility, including the existing Apply flow;
- Monthly Live Salary Report and withdrawal history;
- eligible creator benefits and account status.

Creator Center is a creator-facing view, not an admin authority surface. Creators must not edit or self-approve salary, Beans, VIP/SVIP status, verification, or payout records.

Repository audit note: the current PR #40 changed-file set and the current `App.tsx`, `CreatorProfileScreen.tsx`, and `UserProfileScreen.tsx` sources do not expose a complete Creator Center implementation. The exact original Creator Center source/component still needs to be located before wiring it. Do not substitute a newly invented panel or claim it is already connected.

## Admin authority and backend boundary
- Main Admin Panel remains the authority for global creator/subscription administration.
- Country Admin authority is limited to its assigned country; India Main Admin handles India; Main/Super Admin has global authority.
- Admin-side plan enablement, pricing, validity, creator eligibility, approvals, payment verification, entitlement activation/expiry/revocation and audit history must be enforced server-side.
- Client profile screens may display verified state and submit permitted applications/requests, but may not grant VIP/SVIP or Blue Tick.
- Blue Tick requires approved identity verification; payment alone is insufficient.
- Creator Center may display only the signed-in creator's authorized records. Do not expose subscriber payment identifiers or private subscriber lists publicly.

## Data and integration blockers
- Existing Supabase profile fields cover core identity/business/country/activity/privacy data and profile media, but the audit found no persisted public-user-ID, social-link, highlights, featured-video, verification or admin-role columns in the inspected schemas.
- Do not present local editor values as persisted if no supported backend field or secure storage exists.
- Build a deliberate adapter from authenticated Supabase profile/media/post/follow data into the PRODUCT v6 props only after each field's source and write path are verified.
- Preserve existing profile flows while adding v6 presentation; do not mount a replacement screen until all current capabilities have a verified equivalent.
- No production migrations, production data writes, billing changes, or payment-provider configuration changes are authorized by this document.

## Verification required before merge
- TypeScript strict typecheck.
- Android release build.
- Tests for existing profile flows, media upload/replacement/removal, follow requests, posts/videos, privacy, and Creator Center access boundaries.
- Server-side authorization tests for admin roles, creator self-access, VIP/SVIP entitlement, Blue Tick, salary/Beans records, and country scoping.
- Confirm PR remains unmerged until all checks pass.


## Follow-up source-to-prop mapping audit (2026-12-06)
Read-only inspection of the current feature-branch sources confirms these existing data sources and boundaries:

| PRODUCT v6 area | Existing MEEi source | Integration status |
| --- | --- | --- |
| Profile identity | Authenticated `profiles` row: `display_name`, `username`, `bio`, `website_url`, `profession_category`, `country_code` | Available for a future adapter; keep empty values empty and do not inject demo identity |
| Profile media | `profile_media` rows plus signed URLs from the existing `usay-media` storage bucket | Available through existing hydration and upload/remove handlers; preserve those handlers and their ownership checks |
| Follow state / counts | Existing follows and follow-request state, plus count queries | Keep existing request/accept/decline and privacy behavior; do not replace with local component state |
| Posts / videos | Existing published-post state, media viewer, like and comment handlers | Available through current Profile screen; adapter must preserve mixed Posts and Videos behavior |
| Creator Center | No complete source component identified in the inspected app/profile screens | Blocked pending the original Creator Center source; do not invent or duplicate it |
| Public ID, social links, verified badge, VIP/SVIP, highlights, featured video and favorite shop | No confirmed persisted field/storage + trusted entitlement mapping in the inspected profile schema | Do not display demo values as real or write client-controlled privilege values |

Additional component findings:
- The inline `Profile` in `App.tsx` remains the active signed-in profile route; the imported PRODUCT v6 screens are not mounted there.
- `UserProfileScreen.tsx` currently contains a four-item media slice, while this integration's confirmed gallery limit is three. If this screen is ever used, cap its input/data at three without changing its visual styling.
- `CreatorProfileScreen.tsx` has a local, disabled subscription configuration and intentionally refuses to activate a tier. Keep this fail-closed behavior; never treat it as admin authority.
- The existing inline MEEi Profile and the PRODUCT v6 Creator Profile have distinct visual systems. Do not blend, recolor, retheme, or restyle either one. Preserve each original design exactly; any future mounting decision must be based on a complete feature-equivalence map, not on visual approximation.

No database query, migration, write, storage mutation, UI change, or build was performed as part of this follow-up audit.

## Follow-up requirement: Main Profile Live golden ring animation (2026-12-06)
Final user-approved scope:
- Add a slow, smooth, continuous golden-shine ring only around the signed-in user's own circular avatar on the Main Profile.
- Animate only while the authenticated user owns an active, verified Live session. Stop automatically when that session ends.
- No ring on creator popups, other users' profiles, Live discovery cards, viewer avatars, chat avatars, or any other surface. The earlier creator-popup placement was explicitly cancelled by the user.
- Preserve all original UI layout, colours, borders, typography, spacing, and visual effects. Do not recolour or replace the existing avatar border; the ring is the only approved visual addition.
- Offline Main Profile must retain its original appearance. No extra badge or status indicator.

Implementation/source audit:
- The active signed-in Profile is the inline `Profile` component in `App.tsx`. Its own avatar is hydrated from the authenticated user's `profile_media` row (kind `avatar`) and signed URL in the private `usay-media` bucket. The current active identity JSX still renders name, username, and “Change profile photo” but does not render the circular avatar itself.
- The root `profile.tsx` circular avatar is a hard-coded standalone demo and is not mounted by `index.js`; it must not be connected to the real account or Live state.
- The PRODUCT v6 `CreatorProfileScreen.tsx` contains a circular avatar reference, but it is not mounted as the active Main Profile. Its espresso/gold styling must not be transplanted into the blue MEEi profile.
- The authenticated `get_live_creators` RPC returns `session_id` and `user_id` only for rows with `status = 'live'` and a heartbeat newer than 90 seconds; the SQL comments state that a trusted streaming backend inserts/refreshes those rows only after provider confirmation. The RPC also enforces private-profile visibility and includes the signed-in owner. This is a suitable trusted read signal when matched against the authenticated user ID. Current discovery loading is gated to the Live tab, so the Main Profile still needs its own lifecycle-safe RPC refresh and `live_sessions` realtime subscription, with cleanup on unmount/sign-out. The animation must turn off on RPC errors, missing session, stale heartbeat, or ended session.
- The active Profile now renders the authenticated user's existing hydrated avatar (no demo image or duplicate storage path). A slow 6.2-second continuous gold-gradient rotation is conditionally shown only while the signed-in user's row is returned by `get_live_creators`; the ring animation resets/stops when the verified-live signal is absent, RPC fails, the avatar is unavailable, or a matching `live_sessions` realtime event reports a changed state. The effect subscribes only to the authenticated user's `live_sessions` rows, also rechecks the trusted RPC every 30 seconds so an expired heartbeat is detected even if RLS suppresses a Realtime event, ignores out-of-order RPC responses, updates the tracked user ID on auth changes, preserves the original avatar border above the shine, and removes its interval/channel/auth listener on cleanup. The ring is only in the inline signed-in Main Profile; no other profile, viewer, chat, or Live discovery surface was changed. `expo-linear-gradient` was already present in the app dependencies. TypeScript, runtime, and Android build verification are still pending; the GitHub branch currently reports no workflow runs/status checks for the latest commit.

## Follow-up source trace: exact avatar and creator-popup hosts (2026-12-06)
A deeper read-only source trace was completed before any UI edit:
- The app entry point in `index.js` mounts `AuthGate` and the root `App.tsx`; it does not mount the Expo Router profile route.
- The active signed-in Profile is the inline `Profile` component in `App.tsx`. Its avatar is stored/selected through profile media; the feature branch now renders that same hydrated image in a circular frame within the identity block.
- Root `profile.tsx` contains a circular avatar, but it is a standalone demo screen with hard-coded sample profile data and is not mounted by the app entry point. It must not be treated as the production user's profile or wired to live status.
- `src/screens/UserProfileScreen.tsx` is not mounted by the app entry point and has no circular identity avatar in its inspected profile information section.
- `src/screens/CreatorProfileScreen.tsx` contains a circular creator avatar, but it is not mounted by the active app route and is not the signed-in main Profile. Do not animate it as a substitute.
- In `LiveBroadcastModal.tsx`, the only existing name-tap mini-profile flow is `openViewerProfile`, which is invoked by chat-message usernames and loads viewer profile information. Its `selectedViewer` popup is explicitly a viewer popup, not the creator profile popup requested by the user.
- The viewer's Live room currently renders the stream title and LIVE pill but no creator-name pressable/header identity popup. Do not repurpose the viewer popup, add an unapproved new header or change the Live layout to simulate one.
- The approved Main Profile ring has now been implemented in `App.tsx`. The viewer-side creator-name popup remains outside scope and was not added or changed. No demo avatar, production schema change, or unrelated Live behavior change was introduced.

## Follow-up static import-path audit (2026-12-06)
- A repository-tree check found that `src/components/index.ts` exported `./CreatorProfileScreen`, but the screen is actually located at `src/screens/CreatorProfileScreen.tsx`. This was a concrete TypeScript module-resolution defect.
- Corrected the barrel export to `../screens/CreatorProfileScreen` in commit `144985d6f2bc30fbca900dbc2fd9b8b05fb12a9d`.
- Rechecked relative imports in the changed TypeScript/TSX files against the complete feature-branch tree; no other missing relative import targets were found.
- This is a static path check only. It is not a substitute for `npm run typecheck`, tests, or an Android build; those have not yet run successfully on this branch head.


## Follow-up integration and CI trigger audit (2026-12-06)
- Re-read the current package.json: the project exposes npm run typecheck (tsc --noEmit), but this audit environment did not execute the command against a checked-out dependency tree. No typecheck or Android build pass is claimed.
- The existing TypeScript and Android GitHub Actions workflows are configured for push branches: [main] and pull_request targeting main. PR #40 targets fix/meei-opening-production-polish, not main. Therefore the current workflow filters do not automatically run for this PR. The latest head commit has zero associated workflow runs and zero commit statuses. This explains the empty CI result; it is not evidence of a passing build.
- The Android workflow does expose workflow_dispatch with a branch/ref input, but no manual dispatch was available through the connected GitHub actions in this session. Do not claim an APK exists from this branch.
- A direct source review of src/components/EditProfileModal.tsx confirms that it edits name, tagline, bio, cover/avatar URI, and social-link values locally and forwards them to the supplied onSave callback. The active CreatorProfileScreen only forwards that callback; no verified Supabase adapter is attached, and the screen is not mounted in the active app route. Treat this as UI-only editing, not persistent profile editing. Do not expose it as a working production edit flow until every field has an authenticated, authorized persistence path.
- The creator profile data contract includes publicUserId, verified, subscription tier, social links, highlights, featured video and shop data. Empty local defaults are safe, but these fields must not be populated from client-controlled values or represented as authoritative without verified backend sources.
- No source changes were made for this audit; no production DB, user records, storage objects, branch base, or PR state were changed.


## Follow-up public-profile placeholder and gallery correction (2026-12-06)
- Static review found the unmounted blue UserProfileScreen still defaulted empty props to the sample name `User Name` and reserved public ID `123456`. Removed both sample defaults; the ID row now renders only when a real ID is supplied. This avoids exposing a fake identity or implying the reserved ID belongs to an account.
- Capped this screen's top media carousel to three items, matching the founder-confirmed integration limit. No styles, colors, spacing, typography, or layout were changed.
- Fix committed as `450bd3dc82af9c2b44b2aea43bf4fc2e2f740792`. The component remains unmounted; this correction does not claim profile integration is complete.
- Static source assertions confirmed empty identity defaults, conditional ID rendering, three-item media slice, and absence of the old sample strings. No runtime, TypeScript, or Android build verification was performed.


## Read-only Supabase schema-to-profile mapping (2026-12-06)

The connected Supabase project schema was inspected with verbose table metadata only. No SQL writes, migrations, row reads, storage mutations, or policy changes were performed.

### Verified persisted fields and existing paths
- `public.profiles` (RLS enabled) contains: `id`, `username`, `display_name`, `display_font`, `bio`, `website_url`, `activity_status`, `profession_category`, `is_private`, `account_type`, `business_name`, `business_category`, `business_description`, `country_code`, and `country_name`, plus timestamps and username-change timestamp.
- Active `App.tsx` hydration selects the supported identity/business/country fields from `profiles`. Its `saveProfile` updates those same supported fields using the authenticated session user ID. This existing save flow is the safe adapter for those fields; do not replace it with the unmounted v6 local-only editor.
- `public.profile_media` (RLS enabled) contains `user_id`, `kind` constrained to avatar/cover/post, `position` constrained to 0–2, `storage_path`, `media_type`, `original_name`, and timestamps. It is linked to `profiles.id`. The active app already hydrates signed media URLs and uses the `usay-media` bucket for avatar/cover/post media.
- `public.follows` (RLS enabled) contains follower/followed IDs, notify_posts, created_at, and accepted/pending status. The active app already uses follow data/RPCs; keep follow requests and existing follow state in the current MEEi flows.
- `public.posts` (RLS enabled) contains post owner, post_type, caption, media_path, visibility, created_at, and content_category. It is the source for persisted posts/videos, not the v6 demo arrays.
- `public.subscriptions` (RLS enabled) contains product_type, plan_id, starts_at, ends_at and status (pending/active/expired/cancelled/rejected). Its product_type constraint currently covers verification, caller_tune, profile_theme, and post_promotion. Do not infer VIP/SVIP creator entitlements or payment success from local v6 state.

### Fields with no verified persistence source in the inspected schemas
- No social-link columns or social-link table were found in public or private table listings.
- No `public_user_id` / public profile ID column or dedicated ID reservation table was found in the inspected schemas. The profile's six-digit ID foundation in repository code is not proof that this connected database currently exposes a persisted ID field.
- No verified highlights, featured creator video, favorite shop, creator verification status, or creator VIP/SVIP entitlement fields/tables were found in the inspected schema listing.
- No Creator Center Beans ledger, salary calculation ledger, or withdrawal-history ledger was found in the inspected schema listing.

### Integration decision
1. Reuse the active authenticated `profiles` adapter for the columns that exist.
2. Reuse the existing `profile_media` and `posts` paths for media and content; preserve storage paths, rows, and existing account data.
3. Keep social icons visible with the founder-approved original appearance; disabled or blank links must not be clickable. Do not invent or locally persist a URL and present it as saved.
4. Do not display a public ID, verification badge, VIP/SVIP state, creator earnings, or withdrawal information as authoritative until a verified backend source and authorization contract exist.
5. Do not add columns/tables or alter RLS in this pass. A separate migration proposal and explicit founder approval are required before schema changes.
6. The v6 local EditProfileModal remains disconnected from the active authenticated persistence adapter. Do not mount it as a functional editor until every editable field has a verified persistence and authorization path.

This is schema metadata plus source-code mapping, not a live data audit. No user rows or storage objects were read or modified. No TypeScript test, runtime test, or Android build is claimed.


## v6-to-MEEi adapter compatibility gate (2026-12-06)

A further read-only review checked the v6 social component, its type contract, theme tokens, and the active app profile save adapter.

- The imported v6 `SocialLinkItem` enum currently supports Instagram, TikTok, YouTube, Pinterest, X, and email. The MEEi profile requirements specify Facebook, Instagram, Snapchat, and YouTube. These sets are not equivalent. Do not relabel icons or silently substitute platforms. The adapter/mount must wait until the v6 source is updated through an approved UI-kit change or the founder explicitly approves a platform mapping.
- The v6 `SocialLinksRow` currently keeps icons in their original visual color and disables interaction when a link is disabled or blank. This matches the founder's final interaction rule. Do not introduce muted/opacity styling.
- The v6 theme is explicitly espresso/dark with gold accents. Preserve the original PRODUCT v6 theme tokens exactly; do not recolor it to match another MEEi surface. No theme/style source was changed in this pass.
- Existing active `App.tsx` profile editor already persists the supported profile fields to authenticated `profiles`. Keep it as the authoritative persistence path until a complete v6 adapter exists. Do not wire the v6 local modal to a partial save callback: it also edits tagline, cover/avatar URI and social links, while those fields do not all have matching profile columns.
- The v6 screen's subscription state and tier selector are not connected to a trusted entitlement source. Keep paid-tier UI disabled and do not show VIP/SVIP entitlements based on client state.
- Decision: no profile screen mount, social remapping, theme edits, schema migration, or local-only save behavior was introduced. This avoids changing the frozen kit design or falsely claiming persistence.

No code files changed in this follow-up. This is a compatibility gate recorded for the next approved integration step; typecheck and Android build remain unverified.


## Original PRODUCT repository source verification (2026-12-06)

The original `merlinbigolive/PRODUCT` repository is now accessible. The following checks were performed against its `main` branch without modifying that repository.

### Source layout and preserved original
- PRODUCT `main` contains the v6 source files at the repository root (including `CreatorProfileScreen.tsx`, `EditProfileModal.tsx`, `SocialLinksRow.tsx`, `creatorProfile.ts`, `espressoGoldTheme.ts`, `demoCreatorProfile.ts`, `GoldenShineSubButton.tsx`, and `AdminSubscriptionPanelModal.tsx`).
- Its README/documentation describes these files under a nested `src/` tree, while the live root directory listing places them at the root. Several relative imports are written as though the nested layout exists. The MeetApp PR's `src/` placement follows the documented component structure; the original PRODUCT repository remains untouched.
- Original v6 theme tokens were re-read and remain espresso/gold: `#171311` canvas, `#241E1A` card surface, cream text, blue verified accent, and gold highlights. No colour, layout, typography, spacing, animation, or visual-effect changes are authorized.

### Demo data and interactive behavior
- PRODUCT's original `demoCreatorProfile.ts` contains a sample identity (Maya Johnson), sample avatar/cover URLs, public ID, verified=true, VIP active state, six sample social links, highlights, featured video, latest posts, and favorite-shop items.
- MeetApp's PR copy has already replaced these with empty safe defaults (FREE, no verification, no media, no identity, no social links, no sample content). Keep that sanitization; never restore the original demo profile.
- The original v6 screen includes local-only favorite-bag state and several alert-based placeholder actions for highlights, latest posts and shop navigation. These are not persistent MEEi features and must not be presented as connected functionality.
- The v6 screen uses one cover URI and a circular avatar; it does not implement the existing MEEi three-item cover carousel, Follow/Message actions, follower/following/Beans/Diamonds counters, or the Posts/Videos tabs. Mounting it as the active Profile without equivalent behavior would regress existing MEEi functionality, so the active route remains unchanged until a complete feature-equivalence adapter is ready.

### Social and admin security gates
- Original v6 social platforms are Instagram, TikTok, YouTube, Pinterest, X and Email. MEEi's approved set remains Facebook, Instagram, Snapchat and YouTube. Do not relabel or substitute icons. The original v6 visual component and disabled-icon interaction behavior remain unchanged; a platform-set decision is still required before mounting.
- PRODUCT's original `AdminSubscriptionPanelModal.tsx` is present in PRODUCT but is not included in PR #40's changed-file list. Its actor role and country are selected in client UI state; its `canModifyUser` check is a client-side comparison, not a server-verified authorization decision. It must not be copied into the production route or treated as a secure admin panel.
- The PR's currently integrated `CreatorProfileScreen` intentionally has no active admin control panel and fails closed on subscription-tier selection. Preserve that protection. A production admin surface must obtain actor role, country scope, and permitted actions from trusted server-side authorization and audit logs.
- The original v6 edit modal contains editor fields beyond the verified `profiles` columns, including tagline, cover/avatar URI and social links. Do not expose a partial local save as a successful persisted profile edit.

### Repository/PR status at this audit
- PRODUCT `main` was read only; no file or commit was written to PRODUCT.
- PR #40 remains open, draft, and unmerged. The active app's Profile route is still the inline Supabase-backed `Profile` in `App.tsx`; the v6 CreatorProfileScreen is not mounted.
- No database schema, RLS policy, user row, storage object, or payment configuration was changed. No TypeScript, runtime, or Android build pass is claimed.


## Founder-approved social platform correction (2026-12-06)

This section supersedes earlier provisional platform-set notes in this audit history.

- The final six social options, in order, are **Instagram, TikTok, YouTube, Facebook, X, Email**.
- **Facebook replaces Pinterest**. Pinterest is not an available option; Snapchat is not part of this six-platform set.
- Facebook uses the blue lowercase “f” brand icon (#1877F2). The other five icons retain their approved kit icon identities and original styling.
- The feature-branch SocialPlatformId, safe default profile data, EditProfileModal social editor, and SocialLinksRow currently reflect these six IDs. The edit modal renders the supplied six items, allows handle/URL entry and enable/disable toggles, and forwards the updated object to its callback.
- The six safe defaults have empty handles and URLs and are disabled. The profile row keeps each icon visible in its original appearance; disabled or blank entries are not clickable.
- Important integration boundary: CreatorProfileScreen remains unmounted in the active authenticated MEEi Profile route. Its editor callback is local component plumbing, not a verified Supabase persistence adapter. No social-link table/columns were found in the inspected schema. Therefore do not tell users their social links are saved to their account or visible in the running APK yet.
- This is a documentation correction only; no production schema, RLS, user data, storage, or UI theme/layout was changed. TypeScript, runtime, and Android build checks remain outstanding.
