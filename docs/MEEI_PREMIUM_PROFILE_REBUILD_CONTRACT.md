# MEEi Premium Profile Rebuild — Design and Acceptance Contract

Status: implementation branch created; design contract recorded before runtime changes.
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
