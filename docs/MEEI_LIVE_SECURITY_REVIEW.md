# MEEi Live — Server-Side Security Review

Review target: `work/meei-discuss-live-isolated-review`

Scope: existing LiveKit Edge Function and Live chat/moderation SQL found in this repository branch. This is a source review only. No production Supabase access, SQL execution, migration, Edge Function deployment, merge, or build was performed.

## Executive status

**NOT PRODUCTION-READY for the required age policy or complete chat-entry enforcement.**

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

### 6. Chat send does not require a server-created room membership

The reviewed `supabase_meei_live_chat_fresh_join_cursor.sql` requires a valid active `live_chat_memberships` row when a viewer fetches chat history. However, the reviewed chat-send implementation in `supabase_meei_live_chat_rate_limit_hardening.sql` accepts only `target_session_id` and `message_body`; it checks sign-in, session state, username and moderation, but does not require the sender to have a current membership cursor or prove they joined the LiveKit room. Therefore the read path has a join boundary, but the write path does not enforce the same room-entry condition. The 6-messages-per-10-seconds rate limit is useful but does not fix this authorization gap.

Required correction: make viewer message-send authorization require an active membership belonging to `auth.uid()` and the target session, and ensure the membership is established only after trusted server-side confirmation of LiveKit room presence. Keep a separate narrowly-scoped creator path for the session owner. Update PK chat behavior consistently and test reconnect, leave, stale membership, and cross-session replay. Do not treat a client-supplied membership UUID by itself as proof of room presence.

### 7. Live House tile/backend is not present in the reviewed Live home screen

The reviewed `LiveScreen` currently renders the MEEi Live heading, Countries & regions, and Trending creator discovery. No `Live House` or `LiveHouse` tile/ID is present in that screen. Do not add a decorative tile that opens a dead end: Live House needs a real server-authoritative room/session, ownership/host role, capacity, join/leave lifecycle, moderation, reporting, and Android QA before the tile is connected.

### 8. Live reporting workflow not yet established by this review

The reviewed LiveKit control and chat/moderation files show creator moderation, but this review has not established a complete user-facing Live report workflow with report reasons, evidence minimization, reviewer authorization, status transitions, audit trail, appeal handling, and anti-abuse controls. This is an implementation gap to verify before release, not a claim that no reporting code exists anywhere in the repository.

## Required implementation design — before enabling Live

10. Implement Live House as a real backend-backed room, not a static card. The required visible name is `Live House` and its ID is `LiveHouse`; define capacity, host succession, membership, access controls, reporting, moderation, and reconnect behavior before exposing it.

1. Define one authoritative age-verification record and lifecycle: pending, approved, rejected, expired/revoked. Only a trusted verification/review process may write approval; never trust client-supplied age, DOB, or boolean flags.
2. Minimize sensitive data. Prefer storing verification outcome, verifier/audit metadata, and timestamps rather than raw identity documents or unnecessary DOB. Keep evidence in a separately secured system if legally required; do not expose it to ordinary app clients or Live moderators.
3. Establish an auditable, least-privilege reviewer/admin authorization source before implementing approval actions. Do not infer Main Admin or Country Admin rights from a generic legacy `admin` claim.
4. Create a single server-side eligibility function that fails closed unless the account is at least 13 and has a currently approved 18+ verification status. It must not contain a creator-self bypass.
5. Call that gate before creator room creation/token issuance, activation/session publication, viewer token issuance, chat membership/message access, PK invitation, PK acceptance, and PK room-token issuance. Recheck at sensitive transitions, not only on initial screen load.
6. Ensure RLS, function grants, and SECURITY DEFINER search paths prevent clients from forging verification status or invoking privileged approval operations.
7. On verification revocation, account restriction, or loss of eligibility, stop new tokens and terminate/remove affected Live participants promptly. Define handling for already-issued JWTs and active rooms.
8. Add automated SQL and Edge Function tests for: under-13 account; 13–17 account; adult but unverified; pending/rejected/revoked/expired verification; verified adult; creator-self path; viewer join; chat send/read; PK invite/accept/join; race/revocation after token issue; anonymous caller; forged client fields; chat send without membership; stale or cross-session membership.
9. Preserve privacy: no administrator viewing/monitoring of private video calls. Moderation should rely on reports, metadata, policy signals, and authorized review workflows without adding private-call surveillance.

## Existing controls observed

- LiveKit API secret and service-role key are read server-side from Edge Function environment variables, not embedded in the shown client token helper.
- The Edge Function authenticates Supabase access tokens with `auth.getUser`.
- Viewer room tokens are issued with `canPublish: false`.
- Creator activation checks for a published camera track.
- The Live chat/moderation SQL revokes direct client table access and mediates actions through RPCs.
- Chat sending has a server-side 6-message/10-second per-user rate limit.
- LiveKit control actions use server-side rate-limit RPC calls.

These controls are useful but do not replace age eligibility, room-membership authorization on chat writes, comprehensive role authorization, or end-to-end production testing.

## Release gate

Do not mark MEEi Live production-ready until:
- an authoritative verification workflow exists;
- all entry/token/chat/PK paths enforce the same fail-closed age policy;
- viewer chat sends require current server-established room membership;
- role authorization, report handling and audit logging are tested;
- token revocation/expiry behavior is tested;
- privacy-preserving moderation and reporting are validated;
- Android physical-device tests pass with the required native LiveKit build;
- the user explicitly approves any production migration/deployment.

## Change boundary for this review

Opening screen, Gmail/Google OAuth, AuthGate, `index.js`, and production Supabase remain untouched. This document is an isolated-branch review artifact only.


## 11. Chat-membership trust boundary — deeper call-path review

A follow-up review of `LiveBroadcastModal.tsx`, `supabase/functions/livekit-control/index.ts`, `supabase_meei_live_chat_fresh_join_cursor.sql`, and `supabase_meei_live_chat_rate_limit_hardening.sql` confirms an important distinction:

- The normal viewer UI waits for LiveKit `onConnected`, then calls Edge Function action `chat_join`.
- That Edge Function checks the actual LiveKit participant list for the authenticated user's identity before calling `start_live_chat_membership`.
- However, `start_live_chat_membership(uuid)` is itself granted to the `authenticated` role and only checks `check_live_entry`. An authenticated client can call the RPC directly and create a membership row without passing through the Edge Function's LiveKit-presence check. Therefore the Edge Function check is not currently an exclusive, enforceable membership-issuance boundary.
- The client-side `sendLiveMessage` checks that a viewer has a local `chatMembershipId`, but the call to `send_live_chat_message` sends only `target_session_id` and `message_body`. The SQL function does not check any membership row. The local UI guard is not authorization.
- `get_live_chat_messages` and `get_live_pk_chat_messages` do validate an active membership for viewers, so read authorization is stronger than write authorization. PK chat uses the same `send_live_chat_message` write RPC, meaning the write gap also affects PK chat.
- `end_live_chat_membership` is called on the ordinary viewer leave path, but a crash, force-stop, connectivity loss, or abrupt room disconnect can bypass that client cleanup. A database row with `left_at IS NULL` is therefore not, by itself, proof that the viewer is still physically present in LiveKit.

### Required safe correction before implementation

1. Make membership creation server-only in practice: the Edge Function must verify the authenticated LiveKit participant and create the membership using a service-role-only database operation. Revoke direct client execution of the membership-creation operation; do not accept a client-provided membership UUID as proof.
2. Route viewer chat sends through a trusted server boundary that verifies current LiveKit room presence for the authenticated user, then calls a restricted database insert operation. Alternatively, implement an equally strong, tested presence/revocation protocol; a stale active membership row alone is insufficient.
3. In the database write operation, validate the membership belongs to `auth.uid()` (or a server-asserted actor), matches the exact target session, remains active, and is within the relevant PK/session lifecycle. Keep the creator's own-room path separately and narrowly authorized.
4. Apply the same enforcement to ordinary Live chat and PK chat. Keep history reads bound to the same session-specific membership and ensure PK history checks both participating sessions' eligibility.
5. Cover direct RPC attempts, cross-session membership replay, guessed/foreign membership IDs, reconnect, abrupt disconnect, stale membership, ended session, kickout/block/mute, creator chat, and PK transitions in automated tests.

**Implementation status:** design findings only. No SQL, Edge Function, application code, production Supabase object, deployment, or merge was changed in this follow-up. Do not treat the current membership cursor as a trusted room-presence proof until the issuance and send paths are corrected.


## 12. Creator start/activation and age-gate verification

A direct review of the current `livekit-control/index.ts` confirms that both creator lifecycle actions need the same authoritative eligibility check:

- `start` creates a LiveKit room and issues a creator-publish token after validating the title/country and existing-session state. No age-verification or 18+ approval check appears before room creation/token issuance.
- `activate` checks that the creator is present and publishing a camera track, then inserts the Live session. It does not check an authoritative age-verification/adult-approval state.
- Viewer `join` calls `check_live_entry` before issuing a viewer token, but the reviewed `check_live_entry(uuid)` function checks username, session liveness, blocks and kickouts—not age or adult verification.
- PK invite/accept paths depend on the same incomplete entry checks and therefore do not establish an independent age gate for both creators.

**Required policy:** account age of at least 13 is necessary for Live eligibility; only users with approved 18+ age verification may enter, watch, host, or join Live. This must be enforced server-side before creator token issuance, activation, viewer token issuance, and both sides of PK. Unknown, pending, rejected, expired, or unavailable verification state must fail closed. A UI date-of-birth field or client claim is not authoritative verification.

**Implementation status:** no age-verification workflow or schema has been added by this review. The current reviewed Live paths do not enforce the required policy.

## 13. Reporting scope — existing post reports are not Live reports

The repository does contain a post-report workflow:

- `post_reports` stores reports against `posts`, with reasons such as spam, harassment, hate, violence, nudity, scam, copyright, and other.
- The reviewed admin queue migration adds reviewer, review timestamp, moderation note, and an admin-only review RPC using a server-managed JWT `app_metadata.meei_role` claim.

That is useful for post moderation, but it is not evidence of a Live-room/user/stream reporting workflow. In the reviewed repository tree, no Live-specific report table, Live report RPC, or corresponding Live report queue was found. The required Live report flow remains unestablished by this review: report target and reason, minimized evidence handling, authorized reviewer actions, status/audit trail, anti-abuse controls, and an appeal path still need an explicit design and tests. Private video calls must not be exposed to admin monitoring as a substitute for user reports or privacy-respecting moderation.

## 14. Live House remains a product/backend integration gap

The current `LiveScreen` in `App.tsx` renders the `MEEi Live` heading, `Countries & regions`, and `Trending` creator discovery. No `Live House` tile or `LiveHouse` ID is present in that screen. The reviewed repository tree also contains no dedicated Live House session/room implementation. The required top tile should be labelled exactly `Live House`, with ID `LiveHouse`; it must not be represented by a non-functional placeholder.

Before implementation, define the authoritative room/session record, designated host and backup/moderator roles, seat/capacity enforcement, participant membership and reconnect behavior, age eligibility, creator controls, reporting/moderation, lifecycle/cleanup, and privacy boundaries. Reuse the existing LiveKit infrastructure only after these controls are specified and tested.

**Implementation status:** review/documentation only. No Live House UI, schema, Edge Function, SQL, or production service was changed.
