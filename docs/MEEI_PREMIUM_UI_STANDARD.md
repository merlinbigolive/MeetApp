# MEEi Global Premium UI Standard

Status: founder-approved design standard. Implementation is incremental; this document does not claim every screen has already been redesigned or device-tested.

## Global visual language

Every screen must use one coherent premium design system:
- Elegant, reusable cards with consistent corner radii, subtle elevation, fine borders, balanced internal spacing, and clear content hierarchy.
- Consistent typography scale, font weights, icon sizing, button heights, spacing rhythm, and interaction states.
- Restrained, intentional colour use with accessible foreground/background contrast. Avoid random gradients, excessive decoration, and childish styling.
- Clear loading, empty, error, disabled, success, and confirmation states. Do not show fake data or pretend an unavailable action succeeded.
- Smooth, restrained transitions and touch targets suitable for small Android screens.
- Respect Android status/navigation bars and safe areas; no content or controls may be obscured.
- Use cards where they improve grouping and readability. Do not wrap every line or every icon in an unnecessary card.

## Locked navigation

The main app bottom navigation is immutable in order, icon identity, spacing, and layout:
FEED, SEARCH, LIVE, center + CREATE, GAMES, MESSAGE, PROFILE.
The center + opens exactly Create Post and Go Live. It is not a separate Create tab. Only safe-area clearance and quality polish are allowed.

The in-Live creator and viewer dock is shared and uses five positions:
1. Wide, thin message composer: creator says “Write a Message”; viewer says “Write a Comment”.
2. Three-line MENU.
3. GUEST LIVE.
4. Bold PK with P and K in two different colours.
5. Gift icon.
No labels beneath dock icons. Gift sending remains inactive until the verified server-side Diamonds/Beans ledger is available.

## Screen coverage

- Feed and posts: premium post cards, polished creator identity, media previews, readable captions, and consistent actions.
- Reels and videos: immersive media, stable playback, unobtrusive controls, and clear creator information.
- Profiles: approved inverted-U media gallery and profile rules; do not change approved profile structure while applying shared visual styling.
- Live and PK: shared creator/viewer dock, legible comment cards, reply threads, safe overlays, and stable media presentation.
- Messages: refined inbox/thread cards, readable message bubbles, and consistent media attachments.
- Games: premium Ludo/Chess boards and supporting matchmaking/chat cards without changing game rules.
- Settings, Creator Center, and Admin Panel: consistent grouped settings cards, clear permission states, audit-oriented admin surfaces, and safe confirmation flows.

## Implementation discipline

- Preserve existing backend contracts, RLS, authorization, moderation, and data ownership.
- Never substitute a visual mock for a working backend action.
- Do not introduce new paid services, production migrations, or production data changes without explicit approval.
- Keep existing approved navigation and product rules unchanged unless the founder explicitly changes them.
- Each screen should be updated and tested incrementally. Report exact changed files/commit and distinguish source checks, CI, and real Android device QA.
