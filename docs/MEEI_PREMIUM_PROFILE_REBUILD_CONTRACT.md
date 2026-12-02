# MEEi Premium Profile Rebuild — Design and Acceptance Contract

Status: first runtime implementation committed; awaiting full validation and remaining backend-backed profile fields.

## Implementation progress — 2026-12-02

- Updated the active profile implementation in `App.tsx`; the separate Gemini snippets (`ProfileHeader.tsx`, `UserProfile.tsx`, `ProfileScreen.tsx`, `ProfilePage.tsx`, and `profile/index.tsx`) are not present in this repository tree and are not the app's active profile route.
- Implemented the edge-to-edge, swipeable profile media hero with a four-item cap, natural media proportions, selected-video autoplay, and owner-only upload/removal controls.
- Removed the circular avatar from the active profile hero and centered display name, Public User ID, and username.
- Kept the default profile theme white and added safe, immutable palette definitions for dark Snake Green, purple, and Custom VIP blue. Paid themes are not selectable from a client-only flag.
- Kept normal profiles to one mixed, newest-first POSTS section. Follow and Message controls call the existing Supabase-backed app actions.
- Owner-only Public User ID change remains routed through the existing protected RPC; no direct client write to the ID column was added.
- TypeScript strict check passed on commit `cb3055cc0751c488e1e77fd83fbee6ae923b9118`. The later carousel-label cleanup is visual-only and still needs a fresh run.
- Full Step 1 validation is currently blocked before tests/Expo export by the existing high-severity `tar` dependency advisory reported by `npm audit`. The Android native build job was cancelled; no new APK is claimed.
- Social links are not yet implemented because the current profile schema/persistence only exposes `website_url`. Beans/Diamonds are not shown because no authoritative wallet balance source is exposed. Verified/VIP POSTS+VIDEOS tabs and marquee are not enabled because no authoritative verified/VIP entitlement field is exposed; creator subscription billing is deferred by the approved monetization plan.
- No production Supabase SQL was applied and no payment configuration was changed.


Branch: `feature/meei-premium-profile-rebuild`
Base: `feature/six-digit-public-user-id`
Repository: `merlinbigolive/MeetApp`

## Product decision

Rebuild the MEEi profile experience around the founder-approved `MEEi-Premium-UI-Reference.jpg` visual direction. The reference supplies visual language only; MEEi's previously approved product features and account rules remain authoritative. Do not copy the sample person's name, username, metrics, or artwork.

## Visual direction

- Full-width, edge-to-edge profile photo/video media; never render a circular avatar as the profile hero.
- Reference-inspired editorial composition: a large portrait/media hero with a refined dark translucent information panel overlapping its lower area.
- Oversized, carefully weighted display name; clear Public User ID and username hierarchy.
- Restrained premium typography, intentional spacing, high-contrast controls, precise alignment, subtle depth and restrained accent lighting.
- Premium custom buttons, icon treatment, cards, menus, dialogs and transitions; avoid generic template components and random gradients.
- Preserve the approved default white theme and server-authorized premium themes (dark Snake/Jungle Green, purple, VIP custom blue identity accent). Do not let a client-only flag grant a paid theme.
- Layout must adapt to Android safe areas and small screens, including the founder's Samsung Galaxy A14 5G.

## Approved MEEi profile features — must remain

1. Up to four ordered photos/videos in a swipeable, full-width hero gallery. Preserve natural media proportions; no circular crop, avatar badge, decorative frame, or media labels. Only the selected gallery video may play.
2. Centered display name, six-digit numeric Public User ID for initial assignment (reserved `123456` remains unavailable), and username. Owner-only Change ID control; visitors see the ID but cannot tap it to edit.
3. Follow and Message actions for visitors. Owner sees profile management/edit actions. Show Subscription beside Message only when an authoritative active creator offering exists.
4. Bio, website, Facebook, Instagram, Snapchat and YouTube links. Render only valid, available data; do not invent placeholders.
5. Trusted Fans and Following counts. Beans and Diamonds must come from authoritative wallet ledger balances; never relabel Likes or show fabricated numbers.
6. Normal accounts: one Posts section with regular posts and Reels mixed together, newest first.
7. Only approved Verified Account / Custom VIP profiles: separate POSTS and VIDEOS tabs, with the approved VIP marquee. Do not show these tabs to normal accounts.
8. Preserve profile privacy gates, blocking/follow permissions, owner/visitor differences, media ownership checks, upload/removal safeguards, and session-bound persistence.
9. Preserve approved theme and identity policies. Payment, premium entitlement, and wallet actions remain unavailable until their trusted backend sources exist.
10. Existing global app bottom navigation is locked and must not be changed by this profile work.

## Existing repository findings (before UI implementation)

- The profile is currently composed inside `App.tsx` using an inline `SharedProfileScreen`, `Profile`, and `OtherProfileScreen`.
- The current shared profile places the media gallery and identity content in separate vertical blocks; it does not yet match the reference's overlapping dark information panel.
- The current media helper includes an arch-shaped cut-out over the gallery, which is not part of the approved reference and needs explicit review/removal in the redesign.
- The current stats component only has Fans and Following. Do not fill the missing Beans/Diamonds with dummy values.
- Current profile social-link fields are not yet present in this branch's `PublicProfile` type; add them only with a verified persistence/data contract.
- The current profile owner action row includes Edit Profile and a combined Settings action; keep permissions and working behavior while redesigning the controls.
- Public User ID foundations exist in this branch, but premium theme entitlements and paid ID purchase/expiry are not thereby enabled.

## Implementation gates

- First build the shared owner/visitor visual system without changing database schema or production Supabase.
- Keep behavior and permissions separate from visual presentation; no security checks may be weakened for styling convenience.
- Do not add demo names, fake profile metrics, placeholder social destinations, fake subscriptions, or client-trusted wallet values.
- Add focused component/helper tests for gallery bounds, role-specific controls, and profile content mode.
- Run the repository's unit tests and TypeScript/Expo checks for the exact commit. Report the exact CI run and commit.
- APK generation is not proof of visual quality. Physical Android review must verify media geometry, overlay positioning, text wrapping, safe areas, scrolling, video playback and owner/visitor states.
- No open PR is merged, no production database migration is applied, no secrets/auth provider/payment settings are changed without explicit approval.

## Definition of accepted first milestone

The owner and visitor profile screens share the reference-inspired full-bleed hero and overlapping information panel; circular hero avatars are absent; all existing MEEi profile actions and privacy rules still work; normal versus Verified/Custom VIP content rules are respected; unavailable backend-backed values are omitted rather than fabricated; and the UI passes code-level checks plus founder review on the actual Android device.


## Standalone APK delivery

The `android-apk.yml` workflow now supports both manual dispatch and pushes to `feature/meei-premium-profile-rebuild`. It builds the `preview` EAS profile as a standalone APK, downloads the completed binary, validates the APK ZIP, and uploads a seven-day GitHub Actions artifact. A workflow run and artifact must be confirmed before sharing an APK.
