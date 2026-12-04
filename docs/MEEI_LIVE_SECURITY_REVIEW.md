# MEEi Live — Server-Side Security Review

Review target: `work/meei-discuss-live-isolated-review`

Scope: existing LiveKit Edge Function and Live chat/moderation SQL found in this repository branch. This is a source review only. No production Supabase access, SQL execution, migration, Edge Function deployment, merge, or build was performed.

## Executive status

**NOT PRODUCTION-READY for the required age policy.**

Product policy:
- Accounts younger than 13 must not access Live.
- Only users with an authoritative, approved 18+ age-verification status may enter, watch, host, or join Live/PK.
- Enforcement must be server-side and fail closed.
- Private video calls must not be monitored by administrators.

The currently reviewed implementation does not establish this policy. Do not enable public Live access or claim age-policy compliance until the authoritative verification workflow and every server-side gate are implemented and tested.

## Confirmed gaps

### 1. Creator token issuance has no age gate

In `supabase/functions/livekit-control/index.ts`, action `start` creates a LiveKit room and calls `issueToken(roomName, true, ...)` before any call to `check_live_entry` or equivalent eligibility check.

### 2. Creator activation has no age gate

Action `activate` verifies that the creator is publishing a camera track, then inserts/activates the Live session. It does not check minimum account age or approved 18+ status.

### 3. Viewer entry check has no age gate

The reviewed `check_live_entry(uuid)` SQL checks sign-in, active session, username, creator identity, blocks and kickouts. It does not check age or verified-adult status. The creator-self success branch also returns before any age check.

### 4. PK paths depend on the same incomplete eligibility check

The reviewed `pk_invite` and non-creator `pk_join` paths call `check_live_entry`. Because that RPC lacks age checks, those calls do not establish the required age policy. The PK accept path validates participant/session state but does not independently establish an authoritative age-verification state for both creators.

### 5. Existing tokens can outlive a later eligibility change

The token helper currently issues tokens with a six-hour TTL. A future verification revocation, account restriction, or age-status change must not leave a previously issued token usable for the remainder of a long token lifetime. The final design needs a short, deliberate token lifetime plus server-side revocation/removal handling appropriate to the LiveKit deployment.

## Required implementation design — before enabling Live

1. Define one authoritative age-verification record and lifecycle: pending, approved, rejected, expired/revoked. Only a trusted verification/review process may write approval; never trust client-supplied age, DOB, or boolean flags.
2. Minimize sensitive data. Prefer storing verification outcome, verifier/audit metadata, and timestamps rather than raw identity documents or unnecessary DOB. Keep evidence in a separately secured system if legally required; do not expose it to ordinary app clients or Live moderators.
3. Establish an auditable, least-privilege reviewer/admin authorization source before implementing approval actions. Do not infer Main Admin or Country Admin rights from a generic legacy `admin` claim.
4. Create a single server-side eligibility function that fails closed unless the account is at least 13 and has a currently approved 18+ verification status. It must not contain a creator-self bypass.
5. Call that gate before creator room creation/token issuance, activation/session publication, viewer token issuance, chat membership/message access, PK invitation, PK acceptance, and PK room-token issuance. Recheck at sensitive transitions, not only on initial screen load.
6. Ensure RLS, function grants, and SECURITY DEFINER search paths prevent clients from forging verification status or invoking privileged approval operations.
7. On verification revocation, account restriction, or loss of eligibility, stop new tokens and terminate/remove affected Live participants promptly. Define handling for already-issued JWTs and active rooms.
8. Add automated SQL and Edge Function tests for: under-13 account; 13–17 account; adult but unverified; pending/rejected/revoked/expired verification; verified adult; creator-self path; viewer join; chat; PK invite/accept/join; race/revocation after token issue; anonymous caller; forged client fields.
9. Preserve privacy: no administrator viewing/monitoring of private video calls. Moderation should rely on reports, metadata, policy signals, and authorized review workflows without adding private-call surveillance.

## Existing controls observed

- LiveKit API secret and service-role key are read server-side from Edge Function environment variables, not embedded in the shown client token helper.
- The Edge Function authenticates Supabase access tokens with `auth.getUser`.
- Viewer room tokens are issued with `canPublish: false`.
- Creator activation checks for a published camera track.
- The Live chat/moderation SQL revokes direct client table access and mediates actions through RPCs.
- Rate-limit RPC calls exist for a set of LiveKit actions.

These controls are useful but do not replace age eligibility, comprehensive role authorization, or end-to-end production testing.

## Release gate

Do not mark MEEi Live production-ready until:
- an authoritative verification workflow exists;
- all listed entry/token/chat/PK paths enforce the same fail-closed policy;
- role authorization and audit logging are tested;
- token revocation/expiry behavior is tested;
- privacy-preserving moderation and reporting are validated;
- Android physical-device tests pass with the required native LiveKit build;
- the user explicitly approves any production migration/deployment.

## Change boundary for this review

Opening screen, Gmail/Google OAuth, AuthGate, `index.js`, and production Supabase remain untouched. This document is an isolated-branch review artifact only.
