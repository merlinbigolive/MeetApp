# MEEi Phase 1 Navigation and Deferred Creator Modules

**Branch:** `feature/meei-profile-creator-center-studio-20261207`  
**Status:** Draft integration only. Not merged or released.

## Phase 1 navigation

The seven-position navigation remains exactly:

**Feed | Search | Live | + | Games | IM | Profile**

- The Live position remains visible to preserve the approved navigation layout.
- Live is gated with a Coming Soon message and does not open the Live discovery page or Creator Studio.
- The Create (+) menu keeps the Go Live entry, but it is gated with a Coming Soon message.
- Creator Center and Creator Studio entries are not exposed in Profile Settings during Phase 1.
- Profile, Feed, Search, Games, Inbox (IM), and Create remain the Phase 1 implementation scope.

## Deferred Phase 2 modules

- Creator Center and Creator Studio source folders may remain isolated in this draft branch for later review, but they are not part of the Phase 1 user journey.
- The original `merlinbigolive/LIVE` and `merlinbigolive/STUDIO` repositories remain untouched.
- No live-stream start, join, PK, Audio Room, moderation, gift, wallet, payout, or creator-earnings action is enabled by this Phase 1 gate.
- Re-enable Phase 2 entry points only after their server-authoritative contracts, permissions, tests, and product approval are complete.

## Data and release boundaries

- No Supabase production schema, table, row, storage object, RLS policy, grant, RPC, Edge Function, or secret was changed.
- No payment, payout, withdrawal, Beans, Diamonds, or creator entitlement is implemented by this change.
- This navigation gate does not certify the rest of Phase 1 as complete.
- CI validation is required after this commit. An Android APK build, physical-device smoke test, and Play Store readiness review are still required before release.
- Do not merge or release until all Phase 1 features and security gates pass and the product owner explicitly approves the merge.
