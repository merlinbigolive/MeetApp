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
- A source comparison against `merlinbigolive/PRODUCT/CreatorProfileScreen.tsx` still found visual-parity work to do: the current prop-driven v6 presentation is a partial port and does not yet reproduce every original v6 content-section treatment. Complete the visual comparison and restore the original layout structure without restoring demo content, fake membership, local-only editing, or admin controls before calling Profile complete.
- PR #42 remains Draft/open/unmerged. No APK was built, no Android device test was performed, and no production Supabase change was made.

This document records the approved visual source and integration contract. The core v6 hero/identity/social presentation is connected to MEEi data, but the complete v6 layout and Profile feature verification are not yet complete.
