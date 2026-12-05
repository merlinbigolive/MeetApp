# MEEi PRODUCT v6 Profile Integration — Safe Integration Map

Status: planning/audit only. This document does not authorize UI redesign, production schema changes, payment activation, or data migration.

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
