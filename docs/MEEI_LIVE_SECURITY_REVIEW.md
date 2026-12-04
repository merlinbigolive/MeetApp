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


## 15. Authoritative age-verification architecture

This section is a proposed implementation contract, not a claim that these records or services already exist.

### 15.1 Separate age eligibility from ordinary profile data

Use a private, non-client-writable verification record keyed to the authenticated user. Keep it outside the ordinary profile fields exposed to the app wherever practical. The minimum server-side state should represent:

- account/user ID;
- verification status: `pending`, `approved`, `rejected`, `expired`, or `revoked`;
- verified age band/outcome sufficient to establish 13+ and 18+ without exposing a full date of birth to Live features;
- verification method/provider and an opaque provider transaction reference where needed;
- submitted/decided/verified/expiry/revocation timestamps;
- reviewer or trusted provider actor and a reason code;
- immutable audit events for every state transition.

Do not store raw identity documents, selfie images, full date of birth, or biometric templates in the general Live database merely for convenience. If a lawful verification provider or manual process requires evidence retention, keep that evidence in a separately access-controlled system with a defined retention/deletion policy. Live moderators should receive only the minimum eligibility outcome, never identity evidence.

### 15.2 Trusted state transitions only

Clients may request verification and read a minimal status suitable for their own settings screen. They must never be able to set or update approval, verified age, reviewer identity, provider result, expiry, or revocation fields.

Approval must come from a verified provider callback or an authorized reviewer action performed through a server-side function. Validate callback signatures, timestamps, replay/idempotency keys, provider transaction state, and the user-to-transaction binding. Manual review must use the existing explicit RBAC model with scoped Country Admin and India Main Admin authority; a generic legacy `admin` claim or user-editable metadata is not sufficient. Every decision must produce an audit event.

### 15.3 One reusable fail-closed eligibility decision

Define one server-owned eligibility contract used by every Live capability. Its result must be false if any required record is missing, inconsistent, stale, expired, revoked, or unavailable:

- user is authenticated and account is not suspended/disabled;
- verified age outcome establishes age 13 or older;
- status is currently `approved`;
- verified outcome explicitly establishes 18+ for any Live participation;
- approval has not expired or been revoked;
- any applicable country/legal restriction and platform safety restriction passes.

The 13+ check is a minimum platform threshold, not permission to enter Live. Under-18 users and adults without approved 18+ verification are denied Live access. Do not implement a creator-self bypass, owner bypass, PK exception, Live House exception, or moderator bypass. If an authorized moderator needs to act, that role does not waive age eligibility to join/watch the room.

The server must derive the subject user ID from the validated Supabase JWT. Never accept a caller-supplied user ID, `is_adult`, `age_verified`, DOB, or role as the authorization subject or proof.

### 15.4 Mandatory enforcement points

Run the eligibility decision server-side, immediately before each protected transition:

1. Creator `start`: before creating a LiveKit room or issuing any publish token.
2. Creator `activate`: recheck before publishing the discovery/session record.
3. Viewer `join`: recheck before issuing a subscribe token.
4. Chat: check on membership creation and every send/read boundary; a Live chat membership is not an age-verification substitute.
5. PK: check both creator identities on invite, accept, room join/token issue, and any reconnect/rejoin.
6. Live House: check before seat reservation, room token issue, promotion to speaker/host, and reconnect.
7. Token renewal/reconnect: recheck eligibility rather than relying on the status at the original join time.

Perform the check against authoritative server-side data, not a profile snapshot cached in the mobile app. For multi-step writes, use a transaction or narrowly scoped server RPC so eligibility cannot be changed between the check and the protected state transition.

### 15.5 Revocation and already-connected participants

Token expiry alone is not a revocation strategy: a participant already connected to a LiveKit room may remain connected after the token used to establish the connection expires. On revocation, expiry, account suspension, or loss of eligibility:

- deny all new tokens, renewals, joins, chat operations, speaker promotions, and PK transitions;
- promptly remove the affected participant from every active LiveKit room using the server-side room service;
- end or safely transfer creator/host ownership when the affected user is the host;
- invalidate server-side chat memberships and seat reservations;
- reconcile missed removal events through trusted LiveKit webhooks and a periodic server-side consistency check;
- record the reason and completion/failure state in an audit log, without exposing sensitive verification evidence.

Use a deliberately short token lifetime appropriate to reconnect and renewal behavior, but treat participant removal and server-side rechecks as the enforcement mechanism. If LiveKit removal/reconciliation fails, fail closed for new actions and raise an operational alert; do not silently mark revocation complete.

## 16. Live House backend contract

The exact visible tile name is `Live House`; the stable product identifier is `LiveHouse`. The tile must be connected only after the server-backed room lifecycle exists.

### 16.1 Authoritative records and roles

The backend design should include:

- a Live House room record with immutable ID, stable `LiveHouse` product key, title/description, country/locale, lifecycle status, configured capacity, and timestamps;
- an active room/session instance with a unique LiveKit room name, owner/host, optional backup host, and current lifecycle version;
- participant membership rows tied to authenticated user, exact room/session, role, join/leave timestamps, and status;
- seat reservations and speaker/host assignments enforced atomically on the server;
- role grants with explicit scope and expiry; room host, backup host, moderator, speaker, and listener must not be inferred from client UI state;
- append-only audit events for host transfer, role changes, removals, room closure, and moderation actions.

A room may have only one authoritative active session for its stable room identity unless an explicitly designed multi-instance policy is approved. Enforce capacity in a transaction to prevent two concurrent joins from taking the same final seat.

### 16.2 Join, leave, reconnect, and host succession

The server must validate age eligibility, room status, bans/blocks, capacity, and role before creating a membership or issuing a LiveKit token. Reconnect must reuse or safely replace the same user's active membership and must not create duplicate seats. A heartbeat/webhook reconciliation process must expire stale reservations and detect participants who disappeared without a client leave event.

If the host disconnects, use a deterministic, audited succession policy: transfer to an eligible designated backup host when available; otherwise transition the room to a safe paused/ended state. Do not let a client nominate itself as host or change another participant's role.

### 16.3 Privacy, moderation, and reports

Moderation actions must be server-authorized and scoped to the room. Reports should capture the reported room/session and target, reason, reporter, timestamp, and only the minimum necessary contextual evidence. Provide status tracking, reviewer audit, anti-spam/rate limits, appeal handling, and retention limits. Do not add administrator viewing or recording of private video calls. No private-call surveillance is part of this design.

## 17. Security test matrix and release evidence

The implementation is not complete until automated tests demonstrate all of the following:

| Area | Required negative/positive cases |
|---|---|
| Age policy | Under 13 denied; 13–17 denied; adult unverified/pending/rejected/expired/revoked denied; verified 18+ allowed only while active |
| Trust boundary | Client cannot write approval; forged DOB/age flags ignored; forged user ID ignored; invalid/replayed provider callback rejected |
| Creator | Start denied before room/token creation; activation rechecks; creator-self path cannot bypass |
| Viewer | Join and reconnect denied without current eligibility; no token issued on gate failure |
| PK | Both creators independently eligible on invite, accept, join, reconnect; either revocation terminates the battle safely |
| Chat | No send/read without server-created active membership; direct RPC blocked; foreign/stale/cross-session membership rejected |
| Live House | Capacity race, duplicate seat, role escalation, host disconnect/succession, stale reservation, reconnect and ended-room cases |
| Revocation | Existing connected participant is removed; new tokens and writes denied; failed removal is surfaced and retried |
| Privacy/reporting | No admin media access; report evidence minimized; reviewer scope and appeal/audit controls enforced |

Release evidence must include passing SQL/RPC and Edge Function tests, Android physical-device join/reconnect tests, LiveKit webhook/removal tests, and a reviewed permission/grant matrix. A source-only document review or a successful TypeScript check is not proof that the production policy works.

## 18. Explicit change and implementation boundary

This architecture is documentation only. It does not authorize or perform production Supabase changes. Any future implementation must first be built and tested on an isolated branch/local test database with synthetic users and provider fixtures. Production schema changes, provider setup, verification evidence retention, LiveKit deployment changes, and public Live enablement require separate explicit approval. Opening screen, Gmail/Google OAuth, AuthGate, `index.js`, and production Supabase remain outside scope.


## 19. PK acceptance and token lifecycle — additional call-path findings

A further inspection of the current livekit-control Edge Function and PK SQL narrows the PK findings:

- The PK invite database operations create_live_pk_invite_server, respond_live_pk_invite_server, and moderate_live_pk_viewer_server are revoked from public, anon, and authenticated, and granted to service_role. This is a useful privilege boundary; do not weaken it.
- The Edge Function's pk_respond accept path checks that both Live sessions are active, their heartbeats are fresh, and both creator participants are publishing camera video before calling the service-role RPC.
- However, that accept path does not independently call an authoritative adult-eligibility check for both creators. The database response RPC checks invitation ownership, expiry, and active session count, but has no age-verification check. An eligibility decision made earlier at invite time would also be insufficient if either creator's status changes before acceptance. Recheck both creators immediately before the state transition, inside the trusted server boundary, and protect the transition against a check/use race.
- The pk_join action issues a viewer token for the opponent room after checking the current PK state. Non-creator viewers are checked against check_live_entry for the opponent session; that function currently lacks the required age policy. Creator identities also receive a special path. Neither path currently establishes approved 18+ status for every participant.
- The token helper issues a six-hour LiveKit JWT. This is too long to rely on as the only response to changed eligibility or account restriction. Shorter token TTL is useful defense-in-depth, but an already-connected participant must still be removed server-side and prevented from sending chat or receiving protected data.

### Required PK release conditions

1. Before invite creation, verify both creator accounts are eligible for Live.
2. On acceptance, atomically recheck both creators' eligibility and both current Live sessions before changing the battle to active.
3. Before issuing any PK viewer token, verify the requesting viewer and both creator accounts remain eligible.
4. On PK reconnect, recheck eligibility and current battle/session state; do not rely on a previously returned battle object or an old JWT.
5. If either creator loses eligibility, end the PK safely, remove the affected participant, and prevent new PK tokens/chat access. If a viewer loses eligibility, remove that viewer from both rooms and invalidate the corresponding chat access.
6. Keep the service-role-only RPC grants intact and add tests that authenticated clients cannot call those privileged PK RPCs directly.

Implementation status: source-review finding only. No PK SQL, Edge Function, token TTL, or production configuration was changed.

## 20. Gemini Live source files — repository search result

A fresh exact-name GitHub code search on the repository for DiscussLiveHomeScreen, DiscussLiveNavigator, DiscussEntryBanner, and useDiscussRoom returned no matching files. The supplied Gemini source filenames therefore are not currently present in the searched repository code index. This does not establish that the source is lost or absent from every external location; it means integration cannot safely proceed from the repository snapshot alone.

The 20-file Gemini source set remains the intended source of truth for the MEEi Live UI. Do not recreate those screens from memory, substitute a generic UI, or claim that Gemini's exact design has been integrated. Continue integration only when the original files are accessible as conversation attachments, Library files, or in a confirmed Git branch. Any imported code must be reviewed for navigation/dependency compatibility and connected to the existing backend only after its trust boundaries are corrected.

## 21. Change boundary

This follow-up added source-review findings and integration-search status to this document only. No application source, SQL, Edge Function, opening screen, Gmail/Google OAuth, AuthGate, index.js, production Supabase object, or deployment configuration was modified. No production migration, deployment, merge, or build was performed.


## 22. Gemini UI integration compatibility review

The repository snapshot confirms that the existing application shell is a custom React Native tab/state composition in App.tsx. The app imports its current Live experience directly as LiveBroadcastModal and renders that modal from app-level state. The root package manifest does not declare @react-navigation/native, @react-navigation/native-stack, or expo-linear-gradient. It does declare Expo SDK 54, React Native 0.81.5, React 19.1.0, and expo-router 6.0.24.

This creates integration constraints for the supplied Gemini source set:

1. Do not mount DiscussLiveNavigator as though a React Navigation container already exists. No NavigationContainer or createNativeStackNavigator usage was found in the reviewed app source search. A nested navigator would need an intentional host/container strategy and safe back behavior; otherwise it risks a second navigation root or broken Android back handling.
2. Do not add React Navigation or gradient packages speculatively. First recover the exact Gemini source, enumerate every import and navigator route, then compare each package's Expo SDK 54 compatibility and native build requirements. A new native dependency may require a rebuilt development/production binary, not just a JavaScript update.
3. expo-router being present in package.json is not proof that this app uses file-based routing. The root entry is index.js and the app's visible composition is currently in App.tsx; preserve that established entry path.
4. Keep the supplied Live screen component design intact. Prefer a thin adapter from the existing Live tab/state into the recovered Gemini home/search/create/room/details screens, rather than replacing App.tsx navigation or creating an unrelated top-level app.
5. Before any integration commit, produce an import/dependency inventory, route-to-screen map, state/data contract, and a file-by-file diff plan. Confirm that every route has a real screen and that create/join/leave/back flows return to the existing MEEi Live tab without disturbing other tabs.
6. Keep existing LiveBroadcastModal and backend flows isolated until the replacement flow has passed security review and end-to-end tests. Do not remove the existing path as a side effect of UI integration.
7. No package.json, lockfile, app config, navigation, or application source was changed during this review.

### Integration readiness status

- Exact Gemini source files: not located in the repository code search; do not fabricate or regenerate them.
- Current app shell: custom App.tsx composition; not a verified React Navigation stack.
- Required dependencies for the described Gemini imports: absent from the current package.json.
- Native dependency compatibility: not yet verified against a recovered source import list; no packages installed.
- Safe next action: recover the exact source bundle, inspect all imports and routes, then build a non-invasive adapter plan. Do not begin screen replacement or add native packages before that review.

## 23. Scope confirmation

This compatibility review is based on the current isolated GitHub branch files and repository code search. It is documentation-only. Opening experience, Gmail/Google OAuth, AuthGate, index.js, production Supabase, package manifests, Live SQL, Edge Functions, and Android build configuration remain unchanged. No merge, deployment, or build was performed.

## 24. LiveKit participant lifecycle and webhook review

A repository code search for LiveKit webhook handling (`WebhookReceiver`, webhook terminology, and the configured LiveKit API secret) returned no matching webhook receiver/handler in the reviewed code index. The inspected `livekit-control` Edge Function does use the LiveKit room service to list participants, remove a kicked/blocked viewer, and delete rooms when a creator ends a session. Those explicit action paths are useful, but they do not establish a durable participant lifecycle reconciliation mechanism.

Before public Live is enabled, confirm whether a webhook receiver exists outside the indexed source snapshot. If none exists, implement and test a trusted LiveKit webhook boundary that:
- verifies the webhook signature using the server-held LiveKit API secret and rejects invalid or replayed events;
- maps the provider room and participant identity to the authoritative MEEi session and authenticated user;
- handles participant joined/left, room ended, and relevant participant/track lifecycle events idempotently;
- updates membership/seat state without trusting client leave events;
- reconciles unexpected disconnects, stale chat memberships, stale Live House seats, and ended sessions;
- triggers prompt removal/denial when account, age-verification, moderation, or room eligibility is revoked;
- records minimal operational audit data and retries failed cleanup safely.

Do not infer that a webhook is configured merely because LiveKit credentials are present. Do not expose the webhook secret or accept unsigned client-originated lifecycle callbacks.

### Validation required

Test valid and invalid signatures, replayed event delivery, duplicate/out-of-order events, unknown room names, mismatched participant identities, creator disconnect/reconnect, viewer disconnect/reconnect, abrupt app termination, room deletion, and failed database/provider cleanup. The reconciliation job must be safe to run repeatedly and must not resurrect ended memberships or sessions.

Implementation status: source-search finding and release requirement only. No webhook, database object, Edge Function, LiveKit configuration, or production service was changed.

## 25. Creator start/activation ordering — verified call-path detail

A direct line-by-line review of the current `livekit-control` Edge Function confirms that the creator path has two distinct protected transitions, and both currently lack an authoritative approved-18+ eligibility decision:

1. **Start (`action === "start"`)** validates the title/country and checks for an existing active/stale session. It then creates a LiveKit room and issues a creator publish token before returning the room details. No age-verification/eligibility RPC is called before room creation or token issuance.
2. **Activate (`action === "activate"`)** validates that the room name belongs to the authenticated user and verifies that the creator is present and publishing video. It then inserts the public `live_sessions` row (or accepts an existing active session). No age-verification/eligibility check is performed immediately before activation.
3. **Heartbeat** verifies that the creator remains present and publishing video, then refreshes the session heartbeat. It does not re-evaluate age eligibility or account restrictions.
4. **Cancel** deletes an unactivated room based on the authenticated user's room-name prefix. This is a cleanup path, not an eligibility check.

### Required safe ordering

- Before creating a room or issuing a publish token, resolve the authenticated user's current server-side eligibility and require approved 18+ status.
- Recheck eligibility immediately before activation/session publication; do not rely on the earlier start result.
- Recheck eligibility on heartbeat/renewal and other ongoing creator actions so a revoked account cannot keep a session alive.
- On any failed or unavailable eligibility lookup, fail closed and do not create/activate a room or issue a token.
- Keep cleanup available to safely delete an unactivated room after a failed activation, without granting publish capability.
- Add tests proving that missing, pending, under-18, expired, rejected, revoked, suspended, or unavailable verification state causes zero room creation, zero publish-token issuance, and zero session activation.

This is a source-review finding and proposed correction only. No Edge Function, SQL, room, token configuration, or production Supabase object was changed.

## 26. Reporting schema review — post reports are not Live reports

A targeted repository search and source inspection covered `supabase_post_saves_reports_setup.sql`, `supabase_post_reports_admin_queue_setup.sql`, `supabase_live_chat_moderation_setup.sql`, and `supabase_live_moderation_permission_hardening.sql`.

Confirmed distinctions:

- `public.post_reports` is keyed to `post_id` with a foreign key to `public.posts(id)`. Its allowed reasons are post-oriented (`spam`, `harassment`, `hate`, `violence`, `nudity`, `scam`, `copyright`, `other`). It cannot safely represent a Live session, Live participant, Live chat item, or Live House seat without changing its data model.
- The existing post-report queue supports pending/reviewed/actioned/dismissed states, reviewer identity/time and a moderation note. Its review function is authorized by the server-managed `app_metadata.meei_role = 'admin'` claim. This is useful precedent, but it is not proof of a Live-specific workflow.
- `public.live_moderation_actions` records creator/moderator-issued mute, kickout and block actions against viewers. It is enforcement state, not a user-submitted report: it has no reporter-selected reason, report evidence, report status, reviewer decision, appeal, or report audit lifecycle.
- The repository search did not find a Live-specific report table or Live report-review RPC in the reviewed branch. This is a bounded source-search finding, not a claim about external systems or unsearched deployments.

Required Live reporting design before release:

1. Model a report target explicitly: Live session, creator/participant, chat message, or Live House room/seat event. Validate that the target belongs to the reported session and is reportable at submission time; do not accept arbitrary client-supplied owner IDs.
2. Store reporter, target type/ID, session ID, reason, optional short description, created time, status, reviewer, reviewed time, resolution code, and append-only audit events. Prevent duplicate spam with a documented uniqueness/rate-limit policy that still allows distinct incidents.
3. Keep evidence minimal and privacy-respecting. Prefer references to already-retained public/session metadata; do not record or expose private video/audio call contents, continuous recordings, or unnecessary identity data. Any optional chat evidence must be scoped to the specific reported message and retention policy.
4. Let the reporter see only their own submission/status. Reviewers see only reports permitted by their server-managed RBAC scope. Do not rely on client-side role checks or a legacy generic admin flag.
5. Route all review transitions through server-authorized functions with validated state transitions, reviewer identity, reasoned outcomes, and immutable audit history. Add an appeal path with separate status/decision records and anti-retaliation protections.
6. Test unauthorized cross-session targets, self-report policy, blocked/kicked participants, duplicate floods, malicious evidence payloads, reviewer scope escalation, status replay, appeal replay, and data retention/deletion behavior.

Boundary: this was a repository source review and documentation-only update. No app code, SQL, migration, production Supabase object, Edge Function, or LiveKit configuration was changed. No workflow run, merge, deployment, or APK build is claimed.

## 27. PK transition and teardown review

A direct review of `supabase_meei_live_pk_battle_core.sql` was compared with the `pk_invite`, `pk_respond`, `pk_join`, `pk_end`, and creator `end` actions in `supabase/functions/livekit-control/index.ts`.

Confirmed protections worth preserving:

- The privileged `create_live_pk_invite_server`, `respond_live_pk_invite_server`, and `moderate_live_pk_viewer_server` RPCs are revoked from public/anon/authenticated and granted to `service_role`. Their Edge Function callers authenticate the JWT first and pass the authenticated user's ID as the actor.
- The PK response RPC locks the battle row with `FOR UPDATE`, verifies the invited creator, invite expiry, and that both sessions are live with fresh heartbeats before activating the battle.
- A unique session-lock table/trigger prevents one Live session from being in multiple invited/active PK battles at once.
- `end_live_pk_battle` derives the actor from `auth.uid()` and only lets one of the two battle creators end that battle. Session-end triggers also end associated active/invited PK records.

Remaining security/lifecycle requirements:

1. The Edge Function's PK accept path performs LiveKit participant/video checks before calling the transactional response RPC. Those external checks and the database transition are not one atomic operation. Revalidate both creators' approved 18+ eligibility inside the authoritative transition boundary (or use a short-lived server-issued eligibility assertion bound to both creator IDs and session IDs), and define how a creator disconnect/revocation racing the accept is handled.
2. The SQL response RPC checks session heartbeat freshness but cannot itself prove that each creator is still publishing a camera track in LiveKit. Preserve the Edge Function media check, but treat it as a race-prone external precondition and reconcile immediately after activation; if either creator is absent, stop/cancel the PK and remove any related room access.
3. The `pk_join` action issues an opponent-room viewer token after checking PK state and session heartbeat. Its non-creator path relies on `check_live_entry`; creator identities take a special path. Both creators and all viewers must pass the authoritative 18+ eligibility gate, including those creator paths, at token issuance and reconnect.
4. Creator `end` marks the database session ended and associated PK battles ended before attempting LiveKit room deletion. The deletion failure is logged but does not fail the response or create a durable retry record in this function. Add an idempotent cleanup/reconciliation queue or webhook-driven retry so an ended DB session cannot leave an orphaned room or connected participants indefinitely.
5. PK end and session-end transitions should be idempotent under retries and concurrent end requests. Test simultaneous accept/end, accept after expiry, creator disconnect between media check and activation, eligibility revocation during accept, room-delete failure, and replayed cleanup events.

The existing service-role RPC boundary, row lock, and unique session locks are positive controls and must be retained. They do not replace age eligibility, LiveKit presence proof, or reliable room cleanup.

Boundary: documentation-only source review. No SQL, application source, production Supabase object, Edge Function deployment, LiveKit setting, merge, or build was changed or performed.

## 28. Chat read-cursor lifecycle and stale-membership review

The exact SQL in `supabase_meei_live_chat_fresh_join_cursor.sql` was inspected, including the membership table, start/end functions, read function, and grants. The PK chat read function in `supabase_meei_live_pk_battle_core.sql` was also checked.

Confirmed protections:

- `live_chat_memberships` has RLS enabled, direct table access revoked from anon/authenticated, and service-role table access only.
- A viewer's chat read requires a membership UUID matching the authenticated viewer, requested session, and an unclosed `left_at`; SQL filters history to messages at or after that membership's `joined_at`.
- The PK chat reader checks the base-room membership and the opponent session's current `check_live_entry` result, and clips history to the later of membership join and PK start.
- The membership end RPC only closes a membership owned by `auth.uid()`.

Remaining gaps and required hardening:

1. `start_live_chat_membership(uuid)` is explicitly executable by every authenticated user. It checks `check_live_entry` but does not itself prove LiveKit room presence. The Edge Function `chat_join` does check presence before calling it, but direct authenticated RPC invocation bypasses that Edge check. Revoke direct authenticated execution and make membership creation callable only from the trusted server path after presence verification.
2. Membership validity has no server-enforced maximum age, lease expiry, or LiveKit participant reconciliation. If the app crashes, loses network, or skips `end_live_chat_membership`, the row can remain `left_at is null` and continue authorizing reads. Add short renewable leases or server-maintained presence state, and invalidate memberships on disconnect, kickout, block, room end, and eligibility revocation.
3. The read RPC proves a database membership exists, not that the viewer is still physically connected to the LiveKit room at read time. Bind reads to a fresh server-validated presence lease and recheck moderation/age/block state on each read or lease renewal.
4. The creator read path intentionally bypasses viewer membership and reads from `-infinity`, so it can retrieve the entire retained room chat history. Confirm this is an explicit product/privacy decision; if creators should see only messages from their current broadcast or a retention window, enforce that limit server-side. Creator reads must still be blocked when creator account/Live eligibility is suspended or revoked.
5. PK chat authorization must require valid, unexpired presence for the viewer in the base room and current eligibility for both PK sessions. The current SQL checks a non-closed membership and `check_live_entry` on both sides, but a stale membership can outlive actual room presence. Creator-specific PK read paths also need the same adult-eligibility gate.
6. Add tests for direct RPC attempts, replayed membership IDs, stale membership after crash, expired lease, reconnect creating a fresh cursor, cross-session cursor reuse, kickout/block during polling, PK opponent access revocation, and creator eligibility revocation.

Boundary: this is a source review and documentation-only update. No SQL, app code, migration, production Supabase object, Edge Function deployment, LiveKit configuration, merge, or APK build was changed or performed.

## 29. Live moderator authority, audit attribution, and removal-failure review

Reviewed the moderator assignment and moderation SQL variants, the global-block hardening, and the `moderate`, `pk_moderate`, and `chat_join` actions in `supabase/functions/livekit-control/index.ts`.

Confirmed controls:

- `live_moderators` is RLS-enabled; direct table access is revoked from anon/authenticated and granted to service_role.
- Moderator assignment is creator-only and requires the target not be the creator; global-block hardening also rejects assigning a globally blocked account.
- Moderation SQL checks the active Live session and creator/moderator relationship at action time. The hardened policy limits moderators to temporary mute/kickout; persistent block and reversal actions remain creator-only.
- PK moderation is restricted to mute/kickout, checks an active battle, confirms the target is present in one of the two rooms, and uses a service-role RPC with the authenticated actor ID.
- The ordinary moderation Edge action validates the requested action and delegates authorization to the SQL function; it does not rely only on a client-supplied role.

Gaps and required corrections:

1. **Missing actor attribution in ordinary moderation records.** The reviewed `live_moderation_actions` insert shape records creator, target viewer, session, action and expiry, but does not record the actual actor (creator versus assigned moderator). The creator/admin audit view therefore cannot reliably answer who muted or kicked a user. Add an immutable actor ID, actor role snapshot, request/correlation ID, timestamp and reason/category to a protected append-only audit record. Never accept actor ID or role from the client; derive it from the validated JWT and server-side assignment.
2. **Moderator assignment changes lack a distinct append-only audit trail in the reviewed schema.** The `live_moderators` row records creation and revocation state, but does not identify the assigning/revoking actor, reason, or request ID. Preserve current-state lookup while adding append-only grant/revoke events and a creator-visible history.
3. **Participant removal is best-effort but the API reports success.** For ordinary `kickout` and `block`, the Edge Function first persists the moderation action, then attempts `removeParticipant`; failures are only logged and the response still reports `ok: true`. The database can deny future entry/chat, but this does not prove an already connected participant was removed from media immediately. Record pending removal durably, return an honest pending/partial status, retry idempotently, reconcile participant lists, and alert/escalate after bounded retries. Do not undo the moderation restriction just because LiveKit removal failed.
4. **Mute semantics need a clear contract.** The current mute action blocks chat writes/visibility but does not itself remove media or disable microphone publishing. Label it as chat mute in UI and audit, unless a separately authorized LiveKit mute-track operation is deliberately implemented. Do not imply a chat mute silences audio/video.
5. **PK kickout has a different removal path.** It attempts removal from both PK rooms with `Promise.allSettled`; failed room removals are not surfaced as a durable retry task in the inspected action. Track per-room outcomes and reconcile both rooms, while retaining the PK moderation SQL restriction.
6. Add tests for moderator revocation racing with an action, blocked relationship changes, moderator attempting persistent block/unblock, removal API timeout, one-of-two PK room removal failure, repeated removal events, and audit actor attribution.

Boundary: source review and documentation-only update. No SQL, app code, migration, production Supabase object, Edge Function deployment, LiveKit configuration, merge, or APK build was changed or performed.

## 30. LiveKit token grants, data publishing, and credential lifetime review

Reviewed the shared `issueToken` helper and every call site in `supabase/functions/livekit-control/index.ts`, plus repository searches for LiveKit data-channel publishing APIs.

Confirmed token behavior:

- The helper creates room-scoped tokens with `roomJoin: true`, `canSubscribe: true`, a caller-selected `canPublish` value, and a fixed six-hour TTL.
- Creator `start` issues a token with `canPublish: true`; viewer `join` and PK opponent-room join issue tokens with `canPublish: false`.
- **Every role currently receives `canPublishData: true`**, including viewers who are denied audio/video publishing.
- Repository-wide searches did not find app calls to `publishData`, `localParticipant.publishData`, or `sendText`. This is evidence that no current app use was found, not proof that no indirect/native or future use exists.

Security implications and required hardening:

1. `canPublish: false` does not mean a viewer is unable to publish LiveKit data packets. Viewer tokens still carry data-publish permission. Unless a documented feature requires viewer-originated LiveKit data, issue viewer tokens with `canPublishData: false`; keep creator data permission only where explicitly required. If data messaging is later needed, define allowed topics, server validation, payload limits, rate limits, and moderation rules before enabling it.
2. Replace the single shared token helper's implicit permission policy with explicit role grants (creator, ordinary viewer, PK viewer, and any future Live House seat role). Default every capability to denied, then grant only the capabilities required for that role. Add tests that decode/inspect issued JWT grants for each path.
3. Six-hour token validity is long for a safety-sensitive Live room. Define a shorter renewable credential lifecycle and a server-side revocation/reconnect strategy. A shorter JWT TTL alone does not remove an already connected participant or instantly revoke an issued token; use LiveKit participant removal/room controls plus durable reconciliation on account restriction, age-verification revocation, kickout/block, room end, and PK end.
4. Creator token issuance occurs at `start`, before the public Live session is activated. The creator token's publish permission is therefore granted before the age/eligibility checks that must eventually guard creator access. The existing age-gate findings in sections 15, 25 and 27 remain blocking: validate creator eligibility before room creation/token issuance, revalidate before activation, and handle eligibility changes during an active room.
5. PK opponent-room tokens use the same viewer grant helper. Keep them subscribe-only and apply the same approved-18+ gate to every participant, including both creators; do not allow creator identity shortcuts to bypass eligibility.
6. Test least-privilege grants, data-publish denial for viewers, role confusion, token replay, expired-token reconnect, active participant removal after revocation, and renewal denial after kickout/block or age-status change.

Boundary: source review and documentation-only update. No SQL, app code, migration, production Supabase object, Edge Function deployment, LiveKit configuration, merge, or APK build was changed or performed.

## 31. Live action rate limits and abuse-resistance review

Reviewed the Live chat rate-limit migration, LiveKit action rate-limit migration, PK rate-limit extension, and the rate-limit dispatch in `supabase/functions/livekit-control/index.ts`.

Confirmed protections:

- Rate-limit counters are stored in the private `private.meei_user_rate_limits` table; client roles have no direct table access.
- The counter function derives the account from `auth.uid()`, validates allowed action keys and bounded limit/window inputs, and uses an atomic upsert on the (user, action) key.
- Live chat is limited to 6 messages per authenticated user per 10-second window; message length is limited to 500 characters.
- LiveKit action limits include start 2/hour, join 30/minute, activate 4/minute, moderate 20/minute, heartbeat 12/minute, end/cancel 4/minute. The PK extension adds invite 5/hour, respond 20/minute, PK join 30/minute, PK moderate 20/minute, PK end 5/minute, inbox 30/minute, and chat join 30/minute.
- The Edge Function applies the action limit before dispatching the matching LiveKit action and returns HTTP 429 when the account exceeds its allowance.

Remaining abuse and resilience gaps:

1. These limits are per authenticated account and action key. They do not independently constrain bursts from multiple accounts on one device/network, coordinated account farms, or repeated targeting of one creator/session. Add carefully designed IP/network/device-risk signals and target/session-level limits at a trusted edge layer, with privacy minimization and shared-network safeguards; do not use IP alone as an automatic enforcement verdict.
2. The counter uses a fixed window that resets after the configured interval. A user can burst near the end of one window and again at the beginning of the next. Consider token-bucket or sliding-window enforcement for high-impact actions and chat, with explicit burst capacity.
3. A single per-user counter key does not distinguish target sessions or target accounts. Add secondary per-session/per-target throttles for join floods, repeated moderation attempts against one viewer, PK invite harassment, and chat-join churn. Keep account-wide ceilings as a second layer.
4. The Edge Function currently throws on rate-limit RPC errors, resulting in a generic 500. For abuse-sensitive actions, fail closed (do not proceed when the limiter is unavailable), return a controlled retryable response such as 503, and emit a privacy-minimized operational metric. Never silently bypass limits during database/limiter failure.
5. Review whether routine heartbeat calls share a scarce action budget with user-triggered actions. Keep heartbeat retry behavior bounded and separate from abuse-sensitive user actions where necessary, so transient network retries do not lock a creator out of ending or safely managing a Live.
6. Add observability for allowed/denied counts, action, coarse time bucket, and anonymized account/session references; restrict access and retention. Avoid logging message bodies, access tokens, raw IP addresses, or unnecessary device identifiers.
7. Add automated tests for fixed-window boundary bursts, concurrent requests at the threshold, limiter database failure, action-key mismatch, per-target throttling, shared-network false positives, and recovery after the window expires.

Boundary: source review and documentation-only update. No SQL, app code, migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.

## 32. Live discovery metadata and playback-URL exposure review

Reviewed the `live_sessions` table definition, its active-session RLS policy, the discovery RPC variants, and the Live tab's current consumer.

Confirmed protections:

- Client roles have no insert/update/delete policy for `live_sessions`; trusted streaming backend code is intended to manage session state and heartbeats.
- The privacy-hardening RLS policy limits direct reads to fresh active sessions belonging to the viewer, public creators, or creators followed with accepted status.
- The discovery RPC also filters active/fresh sessions and private-profile visibility. The later discovery variant includes creator Live-room block and kickout filtering; the global-block integration adds global-block checks.
- The current Live tab uses the returned session ID to open the room and uses the thumbnail path for the card image; no use of the returned `playback_url` was found in the inspected Live tab rendering path.

Security concern:

- The discovery RPC return shape includes `playback_url`, and the base `live_sessions` table exposes that column to any authenticated viewer who passes the active-session RLS policy. The schema only checks that a non-null URL begins with HTTPS; that does not establish that it is non-secret, non-replayable, or protected by the LiveKit authorization flow.
- If this field ever contains a direct media playlist, signed playback URL, or other bearer credential, an eligible follower/public viewer could copy or share it and potentially bypass room-token, age-gate, moderation, or participant-removal controls. This review did not establish that current production rows contain such URLs or that the field is presently used by the app.

Required hardening before launch:

1. Treat provider playback URLs and stream credentials as server-only secrets. Remove `playback_url` from all client-facing discovery RPC return shapes and avoid granting direct client SELECT access to the underlying column.
2. Prefer a dedicated public-safe discovery projection/view or RPC that returns only fields needed to render cards (session ID, creator display fields, country, title, safe thumbnail reference, start time). Do not return provider room names, provider URLs, signed playback URLs, API credentials, or private storage paths.
3. Keep room entry mediated by the authenticated Edge Function and short-lived role-scoped LiveKit tokens. Ensure any thumbnail path is resolved through an authorized storage policy or short-lived URL and cannot expose private profile media.
4. Audit every historical/replacement definition of `get_live_creators(text)` so a later migration cannot accidentally reintroduce `playback_url` or omit global-block, room-block, kickout, private-profile, freshness, or age-gate checks.
5. Add tests that inspect the exact RPC output columns and direct table privileges, attempt to read another creator's provider URL, verify that copied discovery data cannot join a room, and verify private-profile/block visibility after changes.
6. If `playback_url` is retained for trusted backend use, move it to a server-only table or column with explicit grants/RLS denial for authenticated clients; do not rely on a UI that currently ignores the field.

Boundary: source review and documentation-only update. No SQL, app code, migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.

## 33. Live session creation, activation, heartbeat, and teardown lifecycle review

Reviewed the `start`, `activate`, `heartbeat`, `end`, and `cancel` branches in `supabase/functions/livekit-control/index.ts`, together with the LiveKit room-name mapping migration.

Confirmed behavior:

- Room names are server-generated using the authenticated creator UUID plus a random UUID; the database has a unique partial index for non-null provider room names.
- `start` checks for an existing `status = live` session, uses a 90-second heartbeat freshness window, and checks whether the creator is still publishing video before attempting stale-session cleanup.
- New LiveKit rooms are created with a 120-second empty timeout and a maximum of 500 participants. The creator token is issued before the database session is created; the session row is created later during `activate`.
- `activate` verifies that the supplied room name has the creator's prefix and that the creator is present with a video track. It then inserts the active session and initializes its heartbeat.
- `heartbeat` checks that the creator remains in the provider room and has a video track before updating `last_heartbeat_at`.
- `end` marks the database session ended, attempts to end associated PK battles, and then attempts to delete the LiveKit room. `cancel` attempts to delete an unactivated room.

Lifecycle reliability and security gaps:

1. **Room creation and session persistence are not one durable operation.** `start` creates the provider room and issues a token, but does not persist a pending-room record. If token issuance, client startup, or the later activation request fails, the room may remain without a database session that a normal session cleanup job can discover. Persist a server-owned pending lifecycle record before or immediately after room creation, with a bounded expiry and idempotent cleanup.
2. **Concurrent start requests can race.** The existing-session lookup and provider-room creation are separate operations. Two concurrent requests may both observe no active session and create separate rooms/tokens for the same creator before either activation inserts a session. Enforce a server-side per-creator start lock or database uniqueness/claim protocol covering pending and active sessions; test simultaneous requests.
3. **Activation idempotency is too broad.** If an active session already exists for the creator, `activate` returns that session ID after checking the supplied room has a creator video track, but the shown path does not verify that the supplied room name is the provider room already mapped to that active session. Require an exact session-to-room ownership match and reject unrelated or superseded rooms; make activation replay safe.
4. **Stale cleanup can leave split state.** The code marks an old session ended before deleting its provider room; room deletion failure is only logged. Persist a cleanup-pending state/job with retry count, last error category, and next-attempt time, and reconcile provider rooms against database lifecycle records. Do not report cleanup complete until confirmed.
5. **End operation is not fully durable or honest about partial failure.** The database session is marked ended before PK teardown and room deletion. The PK update result is not checked, and LiveKit room deletion failure is logged while the endpoint still returns `status: ended`. Use an idempotent teardown state machine/outbox, check each operation, return a truthful pending-cleanup result, and retry/reconcile until provider state matches the database.
6. **Creator heartbeat does not itself enforce a maximum session lifetime or periodic eligibility revalidation.** The 90-second freshness check is a stale-session heuristic, not an adult-verification gate or a complete lifecycle watchdog. Add a server-side scheduled reconciler that expires abandoned pending rooms, detects stale active sessions, verifies provider participants, and applies account/age-status revocation and room-removal policy.
7. **Cancel authorization is based on a room-name prefix.** The authenticated UUID prefix prevents a different user from cancelling another creator's conventionally named room, but a durable pending-room record with an exact owner, room mapping, state, and expiry is stronger than prefix-only ownership. Validate the exact pending record before deleting.
8. Add automated tests for concurrent starts, abandoned start before activation, token-issuance failure, activation replay with a different room, heartbeat loss, provider API timeout, failed PK teardown, failed room deletion, duplicate end/cancel calls, and eventual reconciliation after transient failures.

Boundary: source review and documentation-only update on the isolated review branch. No app code, SQL migration, production Supabase object, Edge Function deployment, LiveKit configuration, merge, or APK build was changed or performed.

## 34. Age-verification enforcement trace and release-blocker assessment

Performed a focused end-to-end trace of the age-verification requirement across the current isolated branch: repository path inventory, the latest `check_live_entry(uuid)` definition, LiveKit creator start/activation/viewer join/heartbeat paths, and the PK entry paths that call the shared entry check.

Repository evidence:

- The branch tree contains no dedicated age-verification schema, migration, Edge Function, provider callback handler, reviewer workflow, or age-status service. Searches for common implementation identifiers such as `age_verification`, `age_verified_at`, `date_of_birth`, `is_adult`, and `verification_status` did not locate an implementation in the reviewed repository.
- The current `check_live_entry(target_session_id)` checks authentication, a fresh active Live session, username readiness, global account blocks, creator blocks, and session kickouts. It does not check an approved 18+ verification status, verification expiry, revocation, or jurisdictional eligibility.
- The function explicitly returns `allowed = true` for the creator after the username and global-block checks. This means the creator branch is not an adult-verification gate.
- The LiveKit `start` path creates a room and issues a publish-capable creator token before any age-verification check. The `activate` path checks room ownership convention and camera publication, but no approved-18+ status. The viewer `join` path delegates to `check_live_entry`, which currently has no adult check.
- PK entry paths reuse the same `check_live_entry` function for relevant viewer/opponent access, so that shared function cannot currently provide the required adult-only guarantee. Creator-specific PK paths also require independent eligibility validation; creator identity must never be treated as proof of age.

Release-blocking conclusion:

**The repository evidence reviewed does not demonstrate an implemented server-side age-verification gate for MEEi Live.** The previously documented age-gate architecture is a recommendation, not an active control. Do not launch or enable Live on the assumption that the existing entry checks enforce 18+ verification.

Required implementation sequence (must remain isolated until separately approved):

1. Define a private, server-owned age-verification record with minimal status data: user ID, pending/approved/rejected/expired/revoked state, verified age band (18+ only), provider/reviewer reference, verification/expiry/revocation timestamps, and immutable audit events. Do not store raw identity documents, full date of birth, biometrics, or provider secrets in client-readable tables.
2. Implement a trusted verification completion path with provider signature validation, replay/idempotency protection, reviewer RBAC where manual review is supported, and append-only audit. Clients must not be able to set or update approval state.
3. Create one fail-closed server-side eligibility function that derives the user from the authenticated context and checks active account status, approved 18+ state, non-expired/non-revoked verification, and country/legal restrictions. Missing, unavailable, malformed, or stale verification data must deny entry.
4. Enforce eligibility before creator room creation and token issuance; recheck before activation; enforce before viewer token issuance; and apply the same gate to PK invite/accept/join, chat membership creation/read/send, Live House entry/seats, reconnect, and token renewal. No creator or moderator bypass.
5. On verification expiry/revocation or account restriction, deny new actions, remove the participant from every active room, revoke chat/seat/membership access, end or safely transfer creator/PK roles, and enqueue durable retry/reconciliation if provider removal fails.
6. Add negative and race-condition tests for unverified, pending, rejected, expired, revoked, under-18, deleted/disabled accounts, country restriction, missing verification service, provider callback replay, concurrent verification state change during join/activation, PK creator bypass, stale token reconnect, and active-room revocation.
7. Before any production rollout, require a separate reviewed migration/deployment plan and an auditable operational process. This review did not authorize production changes.

Boundary: repository inspection and documentation-only update on the isolated review branch. No age-verification implementation, SQL migration, app code, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.

## 35. Live reporting, moderation review, and evidence-retention gap

Reviewed the post-report schema and admin review RPC, the Live chat/moderation schema and RPCs, the Live moderation permission-hardening migration, and the current `App.tsx` report submission UI.

Confirmed existing controls:

- `post_reports` supports reports against `post_id` only, with a fixed reason list, pending/reviewed/actioned/dismissed status, and a uniqueness constraint on reporter plus post.
- The post-report admin queue restricts review to a server-managed JWT `app_metadata.meei_role = admin` claim. Direct client updates are revoked; the review RPC records reviewer, timestamp, and a moderation note, and only changes pending reports.
- Live chat and `live_moderation_actions` tables revoke direct client access. Live moderation is performed through RPCs; a later permission-hardening migration limits moderators to mute/kickout and reserves persistent block/reversal actions to the creator.
- The visible report modal in `App.tsx` is tied to a `FeedPost` and inserts into `post_reports`; the reviewed implementation does not provide a Live-room, participant, or Live-chat report submission flow.

Gaps and risks:

1. **No Live-specific report target or submission workflow was found.** A viewer cannot use the reviewed report flow to report a Live session, creator/participant, chat message, or Live House incident. A moderation action is not a substitute for a user-submitted safety report.
2. **No dedicated Live report-review queue or scoped reviewer workflow was found.** The post-report queue is global-admin based; it does not establish country-admin scope, specialist safety-review roles, escalation, conflict-of-interest controls, or a separate urgent-safety queue for Live incidents.
3. **Review history is not append-only.** The post report row stores only the current status/reviewer/time/note. Re-review, reassignment, escalation, evidence access, and appeal events need a separate append-only audit trail with actor, role, action, timestamp, and minimal reason.
4. **Evidence and retention policy are undefined for Live reports.** Do not record or expose private Live video/audio by default. Define minimal evidence references such as target session/message IDs, timestamps, reason, and limited metadata; set retention/deletion rules, legal-hold exceptions, reviewer access logging, and safeguards against collecting unnecessary private communications.
5. **Post report deletion semantics may destroy report history.** The report schema uses cascading foreign keys to reporter and post records. Account/content deletion could therefore erase a report record and its moderation history. Define pseudonymization or restricted retention for safety records where lawful, instead of uncontrolled cascading deletion; preserve statutory deletion rights and documented retention limits.
6. **One report per reporter/post is permanent at the database constraint level.** This prevents repeat spam, but may also prevent a later distinct incident involving the same post from being reported. Consider a server-enforced deduplication window or incident grouping that allows genuinely new evidence without creating unlimited duplicates.
7. **No reporter-facing status or appeal workflow was found for Live incidents.** Define safe status visibility, notification boundaries, appeal eligibility, independent re-review, and protection against revealing reporter identity or confidential enforcement signals to the reported user.
8. **Urgent danger handling is not specified in the report data model.** Define triage severity, on-call escalation, response targets, emergency/legal escalation criteria, and an explicit user-facing warning that in-app reporting is not an emergency service.
9. Add tests for authenticated-only submission, self-report policy, invalid/nonexistent/cross-session targets, private-room access, report spam/rate limits, repeat incidents, reviewer RBAC and country scope, reviewer self-review conflicts, immutable audit, evidence access logging, retention/deletion, appeals, and urgent escalation.

Required design before implementation:

- Create a dedicated Live incident/report model with validated target types (session, creator/participant, chat message, Live House room/seat event), immutable target/session linkage, controlled reason/severity taxonomy, minimal evidence references, reporter identity protected from ordinary reviewers where feasible, and idempotent submission.
- Keep submission, review decisions, enforcement actions, and appeals as distinct records. Every state transition must be server-authorized and append-only audited.
- Separate safety-team privileges from creator/moderator room controls. A creator's mute/kick/block must not silently close a platform safety report or replace platform review.
- Define data minimization, retention, legal hold, deletion/pseudonymization, regional reviewer scope, urgent escalation, and user appeals before creating the schema or UI.

Boundary: source review and documentation-only update on the isolated review branch. No app code, SQL migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.

## 36. Account deletion, cascading Live data, and media cleanup

Reviewed the Live-related schema definitions, account/profile foreign-key patterns, account-deletion references across the repository, and storage-policy search results.

Confirmed in the reviewed SQL source:

- `public.profiles.id` references `auth.users(id) ON DELETE CASCADE`.
- `public.live_sessions.user_id` references `public.profiles(id) ON DELETE CASCADE`.
- Live chat messages, Live moderation actions, Live chat memberships, PK battle records, Live moderator assignments, popup events, and creator Live boost records use cascading foreign keys to profiles and/or Live sessions.
- The account-deletion search found no dedicated `account_deletion_requests` workflow, scheduled deletion worker, or `auth.admin.deleteUser` implementation in the reviewed repository search results. This is a bounded source-search result, not proof that no external operational process exists.
- Storage policies were found for the existing `usay-media` and `usay-chat-audio` buckets. The reviewed search did not establish a complete Live recording/media bucket lifecycle or deletion job.

Risks and design gaps:

1. **Cascade deletion can erase safety and moderation context.** Deleting a profile can cascade into Live sessions and associated chat, moderation, membership, and PK records. That may destroy records needed for a pending report, appeal, fraud investigation, legal hold, or abuse-pattern review.
2. **Foreign-key cleanup is not the same as provider cleanup.** Database cascades do not delete external LiveKit rooms, revoke already-issued tokens, remove connected participants, or remove provider-side recordings/assets. Account deletion must trigger explicit provider cleanup and verify completion.
3. **No staged deletion lifecycle was located.** A safe deletion workflow needs requested, cooling-off/pending, cancelled, processing, completed, and exception/held states; identity/auth checks; notifications; and an idempotent worker. A simple immediate delete is insufficient for the planned 30-day account-deletion window.
4. **Retention exceptions must be explicit and narrow.** Safety reports, moderation audit, payment/financial records, legal holds, and security logs may need limited retention where lawfully required. Keep them in restricted records with pseudonymized subject references where appropriate, defined retention periods, and access audit—not by keeping the whole account active indefinitely.
5. **Media lifecycle must be independent and observable.** Enumerate every bucket and provider asset class (profile media, posts, chat audio, Live thumbnails, any recordings, exports, cached/transcoded copies, backups). Delete or de-identify each through verified jobs, track failures/retries, and never assume deleting a DB row removes stored bytes.
6. **Creator/room deletion needs ownership handoff or shutdown.** Before deleting a creator account, end all active Live and PK sessions, revoke tokens, remove all participants, cancel invitations/promotions, release room locks, and retry failed provider operations. Do not let cascades silently erase the only record of unfinished cleanup.
7. **Re-registration and identity policy need definition.** Define whether a deleted user may recreate an account, how unique public IDs/usernames are released or reserved, and how anti-ban-evasion controls work without retaining unnecessary identity data.
8. Add tests for cancellation during the 30-day window, duplicate deletion requests, account reactivation, pending reports/appeals, active Live/PK shutdown, LiveKit API failure, storage deletion failure, partial retries, legal holds, audit preservation, and final verification that no active tokens/rooms or unintended media remain.

Required design before implementation:

- Implement a server-owned deletion request state machine and scheduled worker; never rely on a client timer or client-side delete.
- On request, immediately restrict new sensitive activity as appropriate, but clearly distinguish account deactivation from final deletion and explain the cooling-off window.
- At finalization, first stop and reconcile LiveKit/provider resources and revoke credentials; then process user-owned media and database records in a controlled dependency order.
- Preserve only narrowly defined, access-restricted, pseudonymized safety/financial/legal records for documented lawful retention; expire them automatically.
- Provide a user-visible completion result and an internal exception queue for failed provider/storage cleanup. Make every step idempotent and auditable.

Boundary: source review and documentation-only update on the isolated review branch. No app code, SQL migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.


## 37. Global account blocks versus already-connected Live participants and viewer-profile scope

Reviewed the global account-block helper and mutation RPCs, the latest Live entry/chat/viewer-profile RPC definitions, the LiveKit control actions, the current Live viewer-profile UI call site, and the relevant permission-hardening migration.

Confirmed controls:

- `public.is_blocked_for_current_user(other_user_id)` checks `user_blocks` in both directions, so a block in either direction is treated as a relationship block by callers that invoke the helper.
- `block_user(target_user_id)` derives the blocker from `auth.uid()`, rejects self-blocks/nonexistent accounts, inserts the block, and removes follow relationships in both directions. Direct client mutation of `user_blocks` is revoked.
- The global-block integration applies the helper to Live entry checks, chat sending/reading, and creator-side viewer-profile lookup. New viewer token issuance calls `check_live_entry` before issuing a viewer token.
- The viewer-profile RPC is authenticated-only and requires the caller to own a currently live session. The UI calls it from the creator's viewer/chat profile action.

Gaps and risks:

1. **A global block does not actively evict an already-connected Live participant.** `block_user` only writes the block and removes follow rows; it does not notify the LiveKit control service, remove a participant from an active room, revoke their already-issued token, or enqueue a durable removal job. The Live entry check is performed before a new viewer token is issued, but an already-connected participant can continue receiving the room's media until the provider connection is removed or otherwise expires. A six-hour token lifetime is not an immediate revocation mechanism.
2. **Block state changes are not shown as a durable LiveKit reconciliation event.** No transactional outbox/event or verified webhook path was found that turns a new global block into removal from every room involving either account. A best-effort client refresh is not sufficient because either account may be offline and the participant may remain connected.
3. **The viewer-profile RPC validates the creator/session relationship but does not validate that `target_viewer_id` is actually a participant in that session, has an active chat membership, or authored a message in that room.** A caller who owns any active Live session and can invoke the authenticated RPC can supply another profile UUID directly. The returned fields include username, display name, bio, and avatar storage path. The normal UI passes a viewer ID selected from Live UI, but client-side call-site behavior is not a server authorization boundary.
4. **Private-profile visibility is not independently enforced in this RPC.** The function returns the profile fields after its Live creator check and block check; it does not verify the target's profile privacy/follow relationship or narrow the response to the minimum needed for room moderation. RLS does not protect against an over-broad SECURITY DEFINER function's own query.
5. **Global blocking, creator Live blocking, kickout, and temporary mute are separate policy layers.** Their precedence and expected behavior for both parties should be explicit, especially when a block is created while the accounts share an active Live or PK room.

Required design before implementation:

- Make global block creation a server-owned event/outbox transaction. A worker/reconciler must find all active rooms in which either account is present, remove the blocked relationship's participant(s) according to the product's bidirectional-block policy, invalidate chat memberships/seats, and record retryable provider-cleanup state. Do not claim the block is fully enforced until provider removal is confirmed; expose a safe pending state if necessary.
- Recheck block state on token renewal/reconnect and every privileged Live/PK/chat action. Keep short-lived credentials as defense in depth, but do not use token expiry as the only revocation control.
- Restrict `get_live_viewer_profile` to an authenticated creator of the exact active session and a target proven to be a current room participant or valid room member/message sender. Derive or verify participant identity server-side rather than trusting a client-supplied UUID. Apply the intended public/private profile policy and return only fields required by the moderation UI.
- Add tests for block-before-join, block-during-viewing, block while either account is creator, simultaneous block/unblock and reconnect, both directions of block, provider removal timeout/retry, PK rooms, chat memberships, arbitrary profile UUID probing, nonparticipant target, private profile, and cross-session target.
- Preserve an auditable distinction between the user's block action, platform enforcement decision, provider removal attempt, and successful removal confirmation.

Boundary: source review and documentation-only update on the isolated review branch. No app code, SQL migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.


## 38. Live and PK moderation provider-removal failure handling

Reviewed the current `livekit-control` Edge Function moderation and PK-moderation branches, the SQL moderation-action table/RPC definitions, and the existing review findings on moderator authorization.

Confirmed:

- Ordinary Live moderation validates the requested target UUID/action, calls the authenticated `moderate_live_viewer` RPC, and then attempts LiveKit removal for `kickout` and `block`.
- If ordinary LiveKit removal throws, the handler only logs a warning and still returns `{ ok: true }`. The database moderation record may therefore exist while the participant remains connected.
- PK moderation verifies that the target is present in one of the two PK rooms, calls the server-side PK moderation RPC, and uses `Promise.allSettled` for kickout removal across rooms. The settled results are not inspected; the endpoint can return success even when one or both provider removals fail.
- The moderation-action table stores action, creator, viewer, optional session, creation/expiry/revocation timestamps. It does not itself establish a durable provider-removal job, provider response receipt, retry count, terminal failure state, or completed-at timestamp.
- The existing moderator role checks and server-side RPC boundaries are useful controls, but they do not prove that the media provider has enforced the moderation action.

Release risks:

1. A viewer may remain in the room and continue receiving/publishing media after the app tells the creator that kickout/block succeeded.
2. In PK, a participant may be removed from one room but remain in the other, creating inconsistent cross-room enforcement.
3. A warning in Edge Function logs is not a durable operational queue; transient provider errors may never be retried.
4. Returning success before provider enforcement creates misleading UI and audit semantics. “Action recorded” and “participant removed” are distinct outcomes.
5. A persistent database kickout/block check may deny future token issuance while an already-connected participant remains present; reconnect prevention does not solve current-room eviction.

Required design before implementation:

- Persist a server-owned moderation enforcement job/outbox record atomically with the moderation decision, including target, room/session(s), action, actor, reason/reference, attempt state, bounded retry schedule, last provider error category, and confirmed completion time. Avoid storing unnecessary message/media content.
- Return an explicit pending-enforcement response when the database decision is recorded but provider removal is not confirmed. Do not show “removed” until the provider confirms removal or a verified participant-list reconciliation confirms absence.
- For PK, track and confirm removal independently for each room. Retry only failed room operations and reconcile both rooms before marking the action complete.
- Add a signed LiveKit webhook/reconciliation path and a periodic stale-job worker. Make removal idempotent and safe when the participant has already left, the room has ended, or a retry races with reconnect.
- On provider failure, fail closed for future token/renewal/chat actions and keep the enforcement item visible to a restricted safety/operations queue until resolved. Escalate repeated failures; do not expose provider internals to ordinary users.
- Add integration tests for provider timeout, 5xx, participant-already-absent, one-room-only PK removal, duplicate/replayed requests, concurrent reconnect, creator/moderator authorization, worker retry exhaustion, and truthful UI status transitions.

Boundary: source review and documentation-only update on the isolated review branch. No app code, SQL migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.


## 39. Moderator assignment lifecycle, audit attribution, and privilege scope

Reviewed the creator moderator-assignment table and RPCs, the moderator permission-hardening migration, the fail-closed authentication hardening, and the LiveKit control path.

Confirmed controls:

- The live_moderators table has a creator/moderator pair, creation timestamp, and nullable revocation timestamp. A partial unique index prevents duplicate active assignments for the same pair.
- Direct table access is revoked from anon and authenticated; the table is service-role-only.
- set_live_moderator derives the acting creator from auth.uid() and requires that account to own a fresh active Live session. The separate is_live_moderator RPC also rejects a missing authenticated actor and requires creator ownership.
- get_live_moderation_role checks the current active assignment each time it is called. Revoking an assignment therefore prevents later server-side role checks from treating that user as a moderator.
- The hardened moderation RPC allows assigned moderators to mute/kickout only; persistent room blocks and moderation reversals are creator-only. This is a meaningful least-privilege boundary.

Gaps and risks:

1. **Assignment history is not a complete audit record.** The assignment row records when it was created and revoked, but not the assigning/revoking actor, reason, originating session, or a separate immutable event. The current RPC restricts assignment changes to the creator, but the database record does not independently preserve who performed each transition or why.
2. **Moderation-action attribution is incomplete.** moderate_live_viewer derives the actor for authorization, but the reviewed live_moderation_actions insert records the creator and target, not a distinct actor_id. When an assigned moderator applies a mute or kickout, the durable action row therefore does not clearly identify which moderator initiated it.
3. **Assignment scope is creator-wide, not session-specific.** The table key is creator/moderator, without a session or explicit expiry. A moderator assignment remains active for that creator's future Live sessions until revoked. This may be the intended product behavior, but it must be an explicit policy with clear creator-facing disclosure and a way to review/revoke access between sessions.
4. **No target participation check is evident at assignment time.** set_live_moderator checks that the target is not the creator, but the reviewed function does not require the target to be a current participant, eligible account, or otherwise trusted account. If moderator selection is intended to be limited to people present in the room, enforce that server-side.
5. **Revocation and active UI state are separate.** Server-side authorization checks should deny a revoked moderator on the next protected operation, but the reviewed path does not show a push/realtime invalidation event for already-open moderator UI. The UI must not imply continued authority based on stale local state; every sensitive operation must remain server-authorized.
6. **No dedicated moderator-assignment review/alerting path was found in the reviewed schema.** There is no demonstrated append-only assignment event stream, unusual-assignment alert, or searchable creator security history.

Required design before implementation:

- Keep the current creator-only assignment and moderator-only mute/kickout restrictions. Do not broaden moderator privileges as a shortcut.
- Add an append-only live_moderator_audit_events record for grant, revoke, and relevant policy changes, with server-derived actor, creator, moderator, timestamp, optional session context, bounded reason code, and correlation ID. Revoke/update operations must append events rather than overwrite the only history.
- Add a server-derived actor_id to moderation-action records (or a linked immutable event) so creator actions and moderator actions are distinguishable. Do not trust an actor ID supplied by the client.
- Decide and document whether moderator grants persist across a creator's future sessions. If persistent, show the active list and last-used/assignment history to the creator; if session-scoped, bind the grant to a session and expire it automatically.
- If the product intends current-participant-only selection, validate the candidate against the provider participant list on the trusted server path before granting the role.
- Ensure every moderator-only operation rechecks the live assignment in the database; treat UI role state as display-only. Add tests for revoke-then-action, stale UI, creator/moderator attribution, repeated grant/revoke, cross-session persistence, unauthorized assignment, and target-not-present behavior.

Boundary: source review and documentation-only update on the isolated review branch. No app code, SQL migration, production Supabase object, Edge Function deployment, merge, or APK build was changed or performed.


## 40. Live chat content-safety controls and enforcement boundaries

Reviewed the Live chat SQL setup and fresh-join cursor migration, the LiveKit moderation action path, and repository searches for Live chat text filtering or policy enforcement.

Confirmed controls:

- Live chat message bodies are constrained to 1–500 characters and stored through a SECURITY DEFINER RPC; direct client table access is revoked.
- The send RPC requires an authenticated account, a currently active/fresh Live session, a configured username for viewers, and checks creator-level block/mute/kickout restrictions before inserting a message.
- A per-user rate limit is applied in the Edge Function to reduce message flooding.
- Chat history filters messages from accounts currently blocked/muted/kicked by the room creator, and viewer history is bounded by the current join cursor in the fresh-join implementation.
- User reports and moderator actions are separate concepts; a mute/block row is not itself a report-review or appeal record.

Gaps and risks:

1. **No explicit content-policy classifier or text rule engine was identified in the reviewed Live chat send path.** The SQL checks length, account/session eligibility and moderation state, but does not inspect message content for sexual/explicit/vulgar content, targeted harassment, hate, threats, scams, or other prohibited material. Repository search did not surface a separate Live chat text-moderation service; this is a bounded review finding, not proof that no external provider or operational control exists.
2. **No per-message report workflow is established by the reviewed send/read path.** Users need a way to report a specific chat message and its session context without exposing private room media or creating unrestricted evidence capture.
3. **The current “mute” semantics are chat suppression, not verified microphone muting.** The SQL prevents the muted user from sending chat, but the reviewed moderation path does not demonstrate a LiveKit track-mute operation for their audio/video. UI wording must clearly distinguish “Mute chat” from “Mute microphone/audio” unless provider enforcement is implemented and verified.
4. **Creator moderation is not a substitute for platform safety review.** Creator block/mute/kickout gives room-level control but does not provide platform-wide triage for credible threats, child-safety concerns, repeated abuse, or urgent reports.
5. **Message deletion, edit history, and retention are not defined in these reviewed SQL files.** The table has no edit/deletion lifecycle, report/legal-hold linkage, or explicit retention schedule. Cascading profile/session deletion can remove records; retention must be deliberately designed and legally bounded rather than retaining everything indefinitely.
6. **False positives and appeals need a policy path.** Any automated detection should use severity tiers, proportionate actions, human review for consequential account restrictions, transparent user notices, and an appeal process. Do not automatically suspend accounts solely on an opaque classifier score.
7. **No admin surveillance of private video calls should be introduced.** Content safety should use user reports, chat text signals, room metadata, authorized moderator actions and narrowly scoped evidence—not routine administrator access to private video/audio.

Required design before release:

- Define a platform-wide Live chat policy consistent with MEEi's prohibition on nudity, pornography, sexually explicit and vulgar content, plus harassment, hate, threats, scams and spam.
- Add a privacy-minimized server-side text-safety boundary before message persistence, with deterministic checks for clear prohibited patterns and a review/escalation path for uncertain or high-severity cases. Document language coverage and known limitations; preserve the original message for authorized review only under a defined retention/legal basis.
- Add a per-message report action tied to message ID, Live session, reporter, target account and bounded reason codes. Store minimal evidence and protect access with scoped safety-review roles and append-only audit events.
- Separate chat mute, microphone mute, kickout and persistent block as distinct actions. Each must have clear UI labels and provider/database confirmation where applicable; do not claim microphone muting when only chat sending is disabled.
- Define retention, deletion, legal hold, appeal, escalation and user-notice rules. Keep any retained safety record access-controlled, pseudonymized where appropriate, and subject to a documented expiry.
- Add tests for prohibited text, multilingual variants, evasion/obfuscation, benign false positives, spam bursts, blocked/muted users, report authorization, evidence minimization, appeals, and retention expiry.

Boundary: source review and documentation-only update on the isolated branch. No application source, SQL, production Supabase, moderation provider configuration, Edge Function deployment, merge, or APK build was changed or performed.
