# MEEi Approved Profile Layout — Implementation Plan

Status: planning/audit only. No runtime code or database has been changed by this document.

## 1. Locked product layout

The approved profile preview is a layout reference only. Any example person's name or content must never be hard-coded. Every profile renders the real account's own data.

For both the signed-in user's profile and another user's profile:

1. User-uploaded profile photos/videos appear first, flush to the absolute top edge and full screen width. Up to four items, swipeable. No banner, top header, logo, avatar, overlay, media label, placeholder caption, or numbered label may sit above/on the media.
2. Only the actual selected photo/video content is visible in the media area. Photos render normally. Videos auto-play only while their item is active and visible; inactive/off-screen videos pause.
3. Centered display name, then centered numeric User ID.
4. Follow and Message buttons immediately below identity. Show Subscription beside Message only when the creator has an active, server-verified subscription offering enabled.
5. Centered Bio, then centered website link when present.
6. Centered social links/icons for Facebook, Instagram, Snapchat, and YouTube, showing only configured links.
7. Stats row: Fans, Following, Beans, Diamonds. Do not substitute Likes for Beans or Diamonds.
8. A content navigation row directly below the profile content/stats area, with **POSTS** and **VIDEOS** displayed side-by-side on the same horizontal line (for example: `POSTS             VIDEOS`). They must not be stacked vertically. Treat them as two tabs in one row, with a clear but modest gap and a visible selected state. POSTS is selected by default. Selecting either tab changes only the content area below the tab row; keep the profile identity/header layout intact.

   - **POSTS:** one unified, newest-first feed containing the account's published posts and Reels. Do not split Reels into a third profile tab or duplicate the same item.
   - **VIDEOS:** a separate YouTube-style vertical list containing the account's published long-form landscape videos, each up to 15 minutes. Display exactly one video per row, with each row below the previous one; do not use a multi-column grid. Each row uses a landscape (target 16:9) thumbnail/preview, and tapping it opens that selected video for playback in landscape presentation. Enforce the 15-minute maximum and landscape orientation on the server as well as in the upload UI. Keep private-profile, block, moderation, and audience visibility rules consistent with the rest of the profile.

Keep the approved typography, spacing, and arrangement unchanged. Do not introduce a new visual theme or redesign.


## 1A. One Profile screen — two viewing modes

MEEi has one Profile experience, not two separately designed screens. Implement one shared `ProfileScreen` / presentation component with an explicit viewing mode:

- `own`: render the signed-in user's profile data and owner-only controls such as Edit Profile and Settings. Do not show Follow, Message, or Subscription as self-actions.
- `other`: render the selected account's profile data and viewer actions: Follow and Message. Render Subscription immediately beside Message only when a trusted server response confirms that this creator currently has an active subscription offering. If the offering is absent, inactive, unavailable, or cannot be verified, hide Subscription.

Both modes must use the exact same media, identity, bio, website, social, stats, Reels, and Posts layout component. The mode may change action controls and privacy-gated content only; it must not change typography, spacing, media placement, or visual hierarchy. Do not maintain separate copies of the profile layout in `Profile` and `OtherProfileScreen`.

The shared component receives profile data and callbacks as props; it must not infer identity from hard-coded sample data. Numeric User ID must come from the account's authoritative profile record. Follow/Message visibility must continue to respect privacy, block state, and existing chat-request rules.

## 2. Current implementation audit (branch `feature/profile-media-preview`, commit `5fcb132`)

- `Profile` and `OtherProfileScreen` in `App.tsx` still render a top MEEi header, cover backdrop, circular avatar, and the older identity layout. This does not meet the approved layout.
- The current profile stats are Following, Followers, and Likes. Fans can be presented as the agreed label for the follower count, but Likes must not be relabelled as Beans or Diamonds.
- The current profile media uploader supports up to three `cover` items and three `post` featured-media items. `supabase_media_setup.sql` constrains `profile_media.position` to 0..2. The approved top profile media strip needs up to four items; its storage/data contract must be migrated deliberately.
- The existing `profiles` base schema has display name, username, bio, website, privacy, activity and profession fields. The inspected profile setup SQL does not define the four social URL fields or a creator subscription-offering entitlement.
- The inspected schema/setup SQL does not provide a wallet/ledger source for Beans and Diamonds or a distinct Reels data model. These must not be fabricated in the UI.
- The current profile media upload flow already has local preview and explicit confirmation. Keep it intact while changing the profile presentation.

## 3. Data contract work required before UI wiring

### Profile links
Add nullable, validated URL fields for Facebook, Instagram, Snapchat, and YouTube through a reviewed migration. Validate allowed hostnames and normalize URLs server-side or in a shared validation layer. Only render a social icon when its corresponding URL is present and valid.

### Four-item profile media
Design a backward-compatible migration and app update for four ordered profile media items. Preserve existing cover media ordering and storage objects. Update the position constraint, uploader slot count, fetch ordering, removal/replacement logic, and tests together. Do not delete or rewrite existing media merely to change the UI. Avatar storage may remain for compatibility, but it must not render as a circular profile avatar in the approved layout.

### Creator Subscription
The Subscription button must be driven by a server-controlled creator offering/entitlement state, not a client-editable profile boolean. Hide it for users without an active offering. Payment and subscription activation must be verified server-side before the button is shown.

### Beans and Diamonds
Use authoritative wallet/ledger aggregates with privacy and authorization checks. Never trust client-supplied balances and never map Likes to currency. If the wallet ledger is not yet implemented, keep these values out of the live UI until a secure source exists.

### Posts and long-form Videos
- **POSTS tab:** reuse the published-post data and include published Reels in the same unified, newest-first feed. Preserve item type metadata so each item renders correctly; do not duplicate a post or Reel.
- **VIDEOS tab:** implement a distinct long-form video data contract, separate from Posts/Reels. Accept landscape videos only (target 16:9 presentation) with a maximum duration of 15 minutes. Store and validate duration, dimensions/orientation, owner, publication state, audience/privacy, moderation state, and playback asset metadata server-side. Enforce duration/orientation and authorization on the server; client-side checks are only for early feedback.
- Do not silently raise the existing short profile-media/gallery upload limit to 15 minutes. Long-form video upload needs its own reviewed upload pipeline, size/codec limits, resumable transfer where appropriate, processing/transcoding strategy, storage lifecycle, thumbnail generation, and cleanup. Do not display unprocessed or unauthorized assets.
- Videos should be paginated/lazy-loaded, with playback initiated only after a user selects a video. Pause playback when leaving the video view or switching accounts.

## 4. Implementation sequence

1. Complete the profile data-contract audit and agree migration boundaries.
2. Add additive, reversible SQL migration(s) and automated tests; keep them as repository files only until explicitly approved for deployment.
3. Update the profile media model/uploader from three to four top-media slots while preserving current preview, confirm, cancel, ownership, signed-URL, compare-and-swap, and cleanup protections.
4. Replace the duplicated own-profile and other-profile presentation with one shared `ProfileScreen` component and an explicit `own` / `other` viewing mode. Keep layout props/data-driven; mode changes only owner/viewer actions and privacy-gated content.
5. Add active-visible video playback control; ensure only the visible active profile video plays and all others pause/unload as appropriate.
6. Wire social links, creator subscription entitlement, wallet aggregates, the unified Posts feed, and the separate long-form Videos gallery only when their trusted data contracts are available.
7. Run strict TypeScript, unit/integration tests, Expo Android/iOS exports, Android debug build, and review accessibility/contrast and profile privacy behavior.
8. Perform physical Android checks for swipe behavior, full-width top-edge media, video lifecycle, profile switching, and upload/replace/remove. Keep iOS build/export checks in CI; record real-device iOS status honestly.

## 5. Safety and release rules

- No production Supabase migration or policy changes without explicit approval.
- No merge to `main` without explicit approval.
- Keep all changes in a separate draft PR and verify the exact PR head SHA for CI results.
- Do not claim physical-device behavior is tested based only on CI.
- Do not add placeholder media labels, fabricated stats, fake subscription buttons, or hard-coded example profile identities.
