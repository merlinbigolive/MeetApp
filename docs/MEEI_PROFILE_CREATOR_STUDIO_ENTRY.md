# MEEi Profile and Creator Studio Entry Integration

**Branch:** `feature/meei-profile-studio-entry`  
**Status:** integration preview; draft review only. Not merged or released.

## Profile

- The existing MEEi Profile remains the signed-in user's initial tab and retains its current profile/media editing and Supabase-backed data flow.
- Profile Settings provides separate Creator Center and Creator Studio entries.
- Both entries require an authenticated MEEi user and return to Profile on exit.
- The existing Creator Center kit is reused without changing its original screen, component, theme or layout source.

## Creator Studio

- The original Studio kit source is copied into `src/creator-studio-kit/`; the original `merlinbigolive/STUDIO` repository remains untouched.
- Profile Settings → Creator Studio and main navigation + → Go Live open the same Creator Studio route.
- Creator Studio's original Dark Espresso + Gold screens are retained.
- A small outer navigation header identifies the Studio as a UI preview and provides a return-to-Profile action.
- The setup UI is not a production Live implementation. The Start Live and Punishment PK entry actions fail closed with an explanatory message. No demo creator, fake viewer count, local moderation action, gift balance, PK result, or private-room code is represented as a real MEEi server action.
- PK, Multi PK, Audio Room, Private Audio Room, moderation and gifts remain preview-only until each has an approved server-authoritative backend contract.

## Existing Live lifecycle

- `LiveBroadcastModal.tsx` and the deployed `livekit-control` lifecycle are not changed by this branch.
- This branch does not bypass or replace LiveKit start/activate/heartbeat/end/cancel behavior.
- Real Creator Studio Live remains blocked until the server-side creator approval/standing check and scoped admin authorization workflow are implemented and verified at both start and activate.

## Data and release boundaries

- No Supabase production schema, table, row, storage object, RLS policy, grant, RPC, Edge Function or secret is changed.
- No payment, payout, withdrawal, Beans, Diamonds, or creator entitlement is implemented.
- No Android APK build or device test is claimed by this document.
- Do not merge or release until CI, Android build, route/device smoke tests, and security gates pass and the product owner explicitly approves the merge.
