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

