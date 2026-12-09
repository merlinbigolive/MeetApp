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
9. No production Supabase schema/policy/storage/grant/function changes are authorized by this audit. A Profile-only preview APK is authorized only after the Profile audit is complete; do not build it earlier.

## Verification still required
- TypeScript and Expo bundling after integration.
- Unit/regression tests for owner-only edits, social URL validation and persistence, private-profile social-link privacy, media operations, account switching, and entitlement gating.
- Staging-backed tests for any database/storage behaviour that cannot be proven with static tests.
- A Profile-only preview APK is authorized after the Profile audit is complete; the user will install and device-test that preview. The assistant must not claim device testing. A final release APK remains subject to the user's Profile review/approval.
- The user explicitly authorized a one-off Profile-only preview APK immediately after the Profile audit is complete, before Inbox or other Phase 1 pages begin. The user will test and approve Profile before work starts on Inbox.

## Current status (2026-12-08)

### Active MEEi integration
- `MEEiCreatorProfileV6.tsx` is the active shared owner/visitor Profile presentation in `App.tsx`. It uses real MEEi profile fields and existing owner/visitor actions.
- The v6 hero uses the real profile cover gallery (up to three media items), the real avatar, MEEi wordmark, original espresso/gold tokens, glass Edit Profile pill, and original Display Name typography (22px / 700 / 0.2 letter spacing).
- Real profile identity is mapped: display name, username, Public ID, occupation, bio, business details, and privacy state. Public ID is not an edit target; Change ID is owner-only.
- The social row uses the seven MEEi platforms (Facebook, Instagram, Snapchat, YouTube, TikTok, X, Twitch) plus Website, using the v6 circular icon treatment. Visitor links remain behind the existing private-profile access check.
- Fans/Following stats and the Posts/Videos tabs are rendered inside the v6 presentation using espresso/gold styling. Existing MEEi Posts/Reels and landscape Videos are passed through with their existing like/comment/media-viewer handlers.
- The v6 Latest Posts four-column cards are mapped to the authenticated MEEi profile's real published Posts/Reels (maximum four, newest first). Cards open the existing media viewer; View All selects Posts and scrolls to the Posts section. A profile with no posts gets an empty state; locked private visitor profiles receive no Latest Posts data.
- The MEEi wordmark/footer treatment is restored. Privacy and Terms open the existing in-app Policies & Terms modal. Contact is omitted because there is no verified support destination.
- `MEEiEditProfileModalV6.tsx` supplies the v6 dark espresso/gold edit sheet. Its Cover Backdrop and Profile Avatar controls use real MEEi media. Add/replace/remove cover and change avatar call the existing owner/session-guarded `chooseMedia`/`removeMedia` functions. The existing MEEi fields remain editable: account type/business details, display name, username, bio, website, seven social URLs, country, privacy, and activity status. Save calls the existing session-guarded `saveProfile` flow.
- Demo avatar/cover presets, sample profile data, self-service verification, and demo Admin Subscription controls are excluded. The original golden shimmer component remains preserved but must not be shown without server-authoritative subscription entitlement/configuration.

### Deliberately withheld pending real MEEi data
- The source kit's Highlights, creator-selected Featured Video, and Shop My Favorites/storefront sections still have no authoritative MEEi data source. Their original section positions and espresso/gold card treatments are now retained with explicit no-content states; no arbitrary media, demo products, or invented prices are used. The sections are hidden for locked private visitor profiles under the existing profile content access gate.
- Verified and membership badges remain hidden until server-authoritative approval/entitlement data is wired.
- The screen remains a partial visual port of the complete PRODUCT v6 kit. Remaining parity review includes original section spacing/empty card geometry, exact footer/hero styling, icon equivalence, and edit-sheet parity. Do not mark Profile complete until these are verified.

### Verification and safeguards
- CI runs `48060587448` (push) and `48060577446` (PR) both passed all workflow steps on commit `40ca50c37917da6a5d83feecc9962a02217920c0`: generated lockfile/dependency install, Expo Doctor, TypeScript strict check, unit and PostgreSQL integration tests, Expo config validation, and Android bundle export. This export is not an APK build.
- Regression tests cover social mapping, fail-closed profile adaptation, Public ID ownership/rendering, v6 presentation and Latest Posts mapping, and v6 edit modal media/save boundaries.
- PR #42 remains Draft/open/unmerged. No APK was built and no Android device test was performed.
- No production Supabase schema, policies, storage, grants, functions, secrets, migrations, or data were changed. No Chat kit files were changed.

This audit records the approved visual source and integration contract. The core Profile v6 presentation, real-media editor, Latest Posts, and supported footer actions are connected, but the complete v6 layout and Android device verification are not yet complete.

- Commit `2766193137d78c2ad4c57508cc702c588790385e` restores the original Highlights, Featured Video, and Shop My Favorites section slots with honest empty states. Commit `40ca50c37917da6a5d83feecc9962a02217920c0` removes the unsupported View Shop action and adds regression tests for all three empty states, their private-profile gate, and the absence of demo-backed arrays. CI run `48060587448` passed on this exact commit.

### Additional Profile audit follow-up (8 December 2026)
- A source review found that switching between visitor profiles could briefly render media, social links, counts, or posts retained from the previously selected profile while the next profile request was pending. App.tsx now binds visitor data to otherProfileLoadedForId and masks profile-specific fields until the selected profile's own load completes. The locked-private-profile branch marks only its own cleared state as ready. Regression coverage was added to tests/profileV6Presentation.test.cjs.
- The Create flow's Videos category previously allowed a landscape player row to receive portrait or square source video. Added profileVideoAspectRatio.js and a selection-time guard requiring a landscape ratio from 1.70 through 1.85 (approximately 16:9). Missing dimensions fail closed. Regression coverage is in tests/profileVideoAspectRatio.test.cjs.
- The initial CI run after the visitor-data guard failed because two pre-existing static assertions still expected the old unguarded JSX expressions. The assertions were updated to match the new guarded expressions; this is a test expectation update, not a rollback of the privacy fix. Final branch-head CI now passes in both push run #529 (48078844098) and PR run #530 (48078859889), including TypeScript strict check, unit/PostgreSQL integration tests, Expo config validation, and Android bundle export (no APK).
- These changes do not alter Profile v6 visual styling or dimensions. No production Supabase changes, APK build, or device testing occurred.

- Validation checkpoint: visitor-profile data isolation and landscape-video validation are present and covered by regression tests. Final push CI #529 and PR CI #530 both completed successfully on the latest audit commit. Android bundle export passed; this is not an APK build. The audit remains open for media-cleanup recovery design and remaining source/visual parity checks.


### Accepted-follower private profile detail hydration (8 December 2026)

- The discovery RPC intentionally returns only identity basics for private profiles, even after a follow is accepted. The visitor screen previously continued using the discovery result for biography, website, profession, and business details, so an accepted follower could see the media/posts after approval but still see blank profile details.
- The visitor profile loader now fetches the full detail fields only when the selected profile is not private-locked (public profile or accepted follower). For a locked private profile, the query remains limited to `public_user_id`; private profile details are not fetched.
- The returned detail object is tagged to the selected profile ID and cleared at the start of each visitor load, preventing details from a previously viewed profile from carrying over.
- The social-link schema compatibility fallback now fetches the same permitted non-social profile details while omitting unavailable social columns.
- Regression assertions were added to `tests/profileV6Presentation.test.cjs` for the accepted-follower query boundary, profile-ID binding, and legacy schema fallback.
- No visual design changes, production database changes, or APK build. Final CI for the latest code commit is still required.
