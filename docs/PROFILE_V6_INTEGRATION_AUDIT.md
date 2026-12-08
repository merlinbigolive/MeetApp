# MEEi Profile v6 Kit Integration Audit

## Decision
The user explicitly approved `merlinbigolive/PRODUCT` Creator Profile UI Kit v6 as the final visual source on 2026-12-08. Preserve its original visual design as-is: dark espresso/gold palette, cover hero, circular avatar treatment, spacing, cards, icon treatment, gradients, shimmer animation, and the Display Name typography.

The source Display Name style in `CreatorProfileScreen.tsx` is:
- fontSize: 22
- fontWeight: '700'
- color: EspressoGoldTheme.colors.creamPrimary
- letterSpacing: 0.2

Do not replace this typography or redesign the v6 layout.

## Source kit inventory
The original source is in `merlinbigolive/PRODUCT`:
- `CreatorProfileScreen.tsx`
- `EditProfileModal.tsx`
- `SocialLinksRow.tsx`
- `GoldenShineSubButton.tsx`
- `AdminSubscriptionPanelModal.tsx`
- `creatorProfile.ts`
- `espressoGoldTheme.ts`
- `demoCreatorProfile.ts`
- `MEEi Creator Profile v6 Complete Documentation.markdown`

The source screen currently imports `INITIAL_CREATOR_PROFILE` and `INITIAL_ADMIN_SUBSCRIPTION_STATE` from demo data and owns local-only state. The edit modal updates local React state only. The admin subscription panel and tier picker are not connected to MEEi's server-authoritative entitlements. The highlights, featured video, latest posts, favorites/shop cards, preset avatar/cover choices, and email social entry also contain sample/demo concepts. These must not be represented as real user data or real paid entitlements.

## Existing MEEi profile integration points
The current MEEi app already has a substantial authenticated profile implementation in `App.tsx`:
- Authenticated owner profile loading and profile editing.
- Profile persistence through `profilePersistence.js`.
- Profile media gallery upload, replacement, removal, session ownership checks, and signed previews.
- Public profile loading, follow state, private profile access checks, social-link display gating, Posts/Reels and landscape Videos.
- Current profile social fields: `facebook_url`, `instagram_url`, `snapchat_url`, `youtube_url`, `tiktok_url`, `x_url`, `twitch_url`, and `website_url`.

The existing Edit Profile screen already exposes all seven social URLs. The current profile loader has a legacy fallback when the social URL columns are absent; saving omits social columns when the schema is unavailable. Preserve this fail-safe behavior until schema availability is verified. Do not apply production migrations as part of UI integration.

## Required integration behaviour
1. Replace the current profile presentation with the v6 visual source while preserving its visual styles and original Display Name typography.
2. Feed the screen only authenticated MEEi profile data; never import demo profile or demo admin state into the production app.
3. Route Edit Profile save through the existing owner/session-guarded `saveProfile` persistence flow, not local-only `setProfile`.
4. Keep all seven MEEi social links plus Website editable, validated, persisted, removable, and shown only under the existing private-profile access rules. Use the original v6 social row visual treatment, adapted to MEEi's supported platform icons; do not add Email as a substitute for MEEi social fields.
5. Keep Follow, Message, profile media, Public ID, Posts, and Videos connected to their existing MEEi handlers and access controls.
6. Do not expose self-service verified toggles, client-side VIP/SVIP assignment, demo subscription prices, or admin controls from the sample kit. Any membership pill must be driven only by a future server-authoritative entitlement and approved MEEi subscription settings.
7. Do not display fake highlights, featured videos, post cards, favorites, shop prices, sample profile identity, or demo media. Map a section to real MEEi data only when a supported backend source exists; otherwise use the approved empty state without inventing content.
8. Preserve the original kit UI styling. Functional wiring may change data and event handlers, but not the kit's visual design.
9. No production Supabase schema/policy/storage/grant/function changes and no APK build are authorized by this audit.

## Verification still required
- TypeScript and Expo bundling after integration.
- Unit/regression tests for owner-only edits, social URL validation and persistence, private-profile social-link privacy, media operations, account switching, and entitlement gating.
- Staging-backed tests for any database/storage behaviour that cannot be proven with static tests.
- Android device testing before release APK.
- Phase 1 release gate remains Profile, Inbox, Feed, Search, Games, Create (+) ready before APK, unless the user separately authorizes a one-off Profile preview exception.

## Current status (2026-12-08)
- Added the MEEi-to-v6 social-link mapper and regression tests. The mapper uses the seven supported MEEi platforms and keeps Website separate.
- Added a fail-closed profile view-model adapter and tests. It maps only supplied MEEi profile/media/count data, drops unavailable media, caps cover media at four, hides social links unless access is explicitly granted, and accepts verification/subscription only from server-authoritative entitlement input.
- CI run 48046475688 passed all 13 workflow steps on commit 84b83a15274a62d6be37cc249b031a9fdb246592: dependency lockfile generation/install, Expo Doctor, TypeScript strict check, unit and PostgreSQL integration tests, Expo config validation, and Android bundle export (no APK).
- `MEEiCreatorProfileV6.tsx` is now imported by `App.tsx` and used as the shared owner/visitor Profile presentation. The owner receives MEEi cover/avatar/profile fields and the existing Edit Profile and Change ID handlers; visitor profiles receive the selected profile data, existing Follow/Message/Block actions, and privacy-gated social/media data.
- The v6 presentation routes Edit Profile to the existing App modal and owner/session-guarded `saveProfile` flow; it does not use the kit's local-only demo edit modal. Public ID rendering and owner-only Change ID are handled in the v6 component. MEEi's existing Posts/Videos content and stats are passed as children.
- A regression test initially failed because it asserted legacy Profile JSX directly in `App.tsx`; the Public ID is now rendered by the v6 component. The test was updated to assert the new component boundary and owner-only handler wiring. CI run 48055874268 passed dependency install, Expo Doctor, TypeScript strict, unit/PostgreSQL integration tests, Expo config validation, and Android bundle export (no APK) on commit `56dfc65c864da23cd29f7a7bfe608a27fe459888`.
- Latest CI runs 48056806585 and 48056817010 both passed all workflow steps on commit `9b2b9d33603eaa847e1e21d07ef9addbf9984783`: dependency install, Expo Doctor, TypeScript strict, unit/PostgreSQL integration tests, Expo config validation, and Android bundle export (no APK).
- Source comparison confirms `EspressoGoldTheme` tokens and `SocialLinksRow` styles are identical to the original v6 source. The current hero keeps the 252px hero/220px cover treatment, 78px avatar, glass Edit Profile pill and original Display Name typography; demo script text and sample preset imagery were intentionally not carried over.
- Visual parity is still incomplete. The original source includes highlights, a featured-video card, Latest Posts cards, Shop My Favorites cards, and a footer treatment. These are not yet represented by the current MEEi screen. Their demo/sample content must stay excluded; each section needs a decision based on whether a genuine MEEi data source exists and, if not, the approved empty-state treatment. The current screen also renders MEEi's real Fans/Following stats and Posts/Videos tabs; verify their placement against the approved design rather than assuming they are part of the original v6 kit.
- Original v6 verification and membership badges are not currently rendered. The app does not yet pass server-authoritative verification/subscription entitlements into the component, so no badge or paid-tier action is shown; do not infer these from local profile values.
- PR #42 remains Draft/open/unmerged. No APK was built, no Android device test was performed, and no production Supabase change was made.

This document records the approved visual source and integration contract. The core v6 hero/identity/social presentation is connected to MEEi data, but the complete v6 layout and Profile feature verification are not yet complete.

- The v6 Edit Profile sheet is now wired to the existing MEEi save flow and real avatar/cover media handlers. The original preset-image selectors are replaced with actual profile media controls; the self-service verification toggle and admin subscription panel remain excluded. The new `tests/profileV6EditModal.test.cjs` checks these boundaries.
- Latest CI run `48058131323` passed all checks on commit `d22c65e15832ee1fd4c3ef88a2f626e184633b32`, including strict TypeScript, unit/PostgreSQL integration tests, Expo config validation, and Android bundle export (no APK). A second parallel run on the same commit is still in progress.


- Latest Posts has now been added back in the original v6 four-column card treatment and is populated only from the authenticated MEEi profile's published Posts/Reels (maximum four, newest first). Cards open the existing MEEi media viewer; View All selects the Posts tab and scrolls to the Posts section. Visitor Latest Posts are suppressed while a private profile is locked. A no-post profile shows a no-content state rather than demo cards.
- Data-source review confirms no existing MEEi backend source for creator Highlights, creator-selected Featured Video, or Shop My Favorites/storefront products. These demo-backed sections and sample prices remain excluded until real backend support exists; they must not be populated from arbitrary recent media or invented products. The original footer treatment is restored with the real MEEi wordmark and heart accent. Privacy and Terms now open the existing in-app Policies & Terms modal; no demo footer slogan or invented Contact details are used.
- CI run 48059187037 on current HEAD `36ad380b39571f4d45615ba8b24b6e2b1008ac63` has passed dependency installation, Expo Doctor, and TypeScript strict check; PostgreSQL client install and the unit/integration tests, Expo config validation, and Android bundle export are still running/pending at the time of this audit update.

- The original hero script-overlay treatment is restored using the full MEEi wordmark in the source typography, rather than the demo `scriptOverlayText` value. A regression assertion covers the hero wordmark and footer treatment.

- The footer's Privacy / Terms action is wired to the existing `legalVisible` modal state in `App.tsx`; it opens the app's current policy and terms draft. Contact was omitted because no verified support contact destination is available.
