# MEEi Creator Studio — Independent Audit & Profile Integration Readiness

Status: read-only source audit and branch-only planning. No Creator Studio source files were changed, copied into the app, merged, or deployed by this audit.

## Product boundary and user-approved direction

- Creator Studio is a separate module from Creator Center.
- The intended future access path is **MEEi Profile → Creator Studio**, as a separate destination from **MEEi Profile → Creator Center**.
- Do not put Creator Studio inside Creator Center, and do not add Creator Studio tabs, buttons, or features inside the original Creator Center UI.
- Preserve the Creator Studio kit's approved Dark Espresso + Gold design and its screen layouts/visual behavior. Do not redesign the kit while auditing or integrating it.
- Keep the original source repository `merlinbigolive/STUDIO` untouched. Any path normalization, compatibility work, backend adapters, and tests must happen in an isolated integration copy/branch after review.
- This document does not authorize merging PR #40, changing production Supabase, adding migrations/RLS, or implementing live streaming/payment/payout services.

## Source repository snapshot

- Repository: `merlinbigolive/STUDIO`
- Default branch: `main`
- Repository is public and separate from `merlinbigolive/MeetApp`.
- The source tree currently contains the UI kit files at repository root: `App.tsx`, `CreatorStudioNavigator.tsx`, `StudioHomeAndSetupsScreen.tsx`, `FullScreenLiveAndPunishmentScreen.tsx`, `StudioPrimitives.tsx`, `ViewerProfileAndManageModals.tsx`, `creatorStudio.ts`, `creatorStudioTheme.ts`, and `demoCreatorStudioData.ts`, plus `README.md`, `package.json`, `tsconfig.json`, and preview/documentation assets.
- The README describes a nested `src/` directory structure, but the current Git tree has these source files at the repository root and no `src/` directories.
- This creates a concrete path-resolution blocker in the current snapshot: root `App.tsx` imports `./src/navigation/CreatorStudioNavigator`, while the tree has `CreatorStudioNavigator.tsx` at root. The navigator imports `../theme`, `../types`, and `../screens`, while those files are also at root. These paths do not match the checked-in tree.
- Therefore the source snapshot must not be assumed to build as-is. Before any integration, create a separate working copy with a verified, consistent folder layout and imports; do not repair or rewrite the original `STUDIO` repository.

## UI kit inventory and preserved intent

- Studio home/setup: Live, 1V1 PK (Normal and Official), Multi PK, public Audio Room, and Private Audio Room.
- Full-screen Creator Live: creator name with Follow directly below; viewer count; chat; message composer with emoji; three-line creator menu; Guest Live; PK menu; Gift drawer; exit confirmation.
- PK flows include Normal/Official 1V1, Multi PK, and Punishment PK.
- Viewer profile/manage modal includes Kick Out, Mute/Unmute, Make Admin, and a fourth reserved action slot. Do not decide or activate the fourth action without the user's explicit product decision.
- Private Audio Room preview uses a five-digit friend code. The real implementation must generate, store, expire, and validate invite codes securely on the server; never ship the preview's hard-coded code.
- Theme tokens define the Dark Espresso + Gold visual system. Preserve the original palette, typography, spacing, radii, component styling, and screen composition.

## Prototype-only behavior and production blockers found in source

The current kit is a frontend preview, not a production live system:

1. **No real broadcast pipeline:** the full-screen video area is a local view/watermark/camera-off placeholder. No RTC/live-stream SDK, ingest/publish flow, playback session, or network reconnect lifecycle is connected.
2. **Demo identities and telemetry:** creator/viewer/PK candidate/chat/gift data are imported from demo data. The displayed 788 viewer count is a sample baseline adjusted locally when a demo viewer is removed; it is not a live audience count.
3. **Local-only follow and chat:** Follow toggles component state. Sending chat appends to a local array. Neither action is wired to MEEi's authenticated follow/chat services or a realtime chat backend.
4. **Local-only moderation:** Kick Out, Mute/Unmute, and Make Admin update local React state. No server authorization, moderator-role check, audit record, or authoritative room membership update is connected.
5. **PK timers are not authoritative:** Normal PK expiry uses a client-side interval. Official PK request state is represented by a local four-hour value. Server-side request creation, expiry, accept/reject, participant eligibility, and race-condition handling are absent.
6. **Private-room code is unsafe for production:** the preview initializes a fixed five-digit code (`48291`) in client state. The attempt counter/rate-limit preview is also local and can be reset in the UI. This is not secure invite validation, rate limiting, or private-room access control.
7. **Audio/guest/multi-PK state is local:** seat requests, room comments, guest state, participant selection, and result states are preview state, not server-backed sessions.
8. **UI-state simulator is preview chrome:** the root navigator renders a UI State selector for loading/empty/error/permission/reconnecting. It must remain a development/preview tool and must not appear in the production Creator Studio screen.
9. **Demo entitlements and money:** no real payment, gifts ledger, Beans/Diamonds accounting, withdrawal, or payout service is connected. Do not make paid actions appear successful or alter balances from the client.

## Required integration architecture

### Approved Creator Studio launch paths

Creator Studio is one shared module with two distinct entry points:

1. **Main navigation `+` → Go Live → Creator Studio.** Follow the familiar live-platform flow: the user opens the existing `+` menu, chooses **Go Live**, and lands on Creator Studio's Live Setup screen. The creator then chooses the appropriate supported mode and proceeds through the Studio's own setup/start flow.
2. **MEEi Profile → Creator Studio.** This is a separate Profile-level shortcut to the same Creator Studio module, not a second Studio implementation.

- Keep **Profile → Creator Center** as a separate destination. Do not place Studio inside Creator Center or modify the original Creator Center UI.
- Preserve every existing action in the current `+` menu. Before implementation, inspect its exact current options and handlers on the target branch; add/route only the approved **Go Live** path and regression-test all other options. Do not replace the `+` menu or assume its other labels/actions.
- The `+` entry point must open the Creator Studio Live Setup flow, not the viewer-side Live screen. Creator Studio remains responsible for creator setup, start/end controls, and creator-side session management; viewers use the separate viewer Live experience.
- Both entry points must resolve to the same authenticated Studio navigation boundary and enforce server-side creator eligibility before allowing a live session to start.

- Add a distinct Profile-level Creator Studio destination only after the standard Profile route is safely integrated. Keep Creator Center as its own separate destination.
- The Profile entry must pass the authenticated MEEi user/session identity into a Studio integration boundary; never trust a client-supplied public ID, role, country, or creator entitlement.
- Keep original UI screen components visually unchanged. Put adapters, navigation wrappers, service interfaces, and platform compatibility fixes outside the original screen files wherever possible.
- Replace preview data sources with typed, authenticated service interfaces. Until a real service is configured and verified, fail closed and show an explicit unavailable/permission state rather than fabricated live data.
- Keep Creator Studio Live separate from the viewer-side Live screen. Creator Studio owns creator setup, start/end controls, host moderation, and creator-side session management.
- Reuse existing MEEi follow/chat services only after their authenticated contracts and behavior are verified; do not create competing local-only versions.
- All room membership, PK lifecycle, private invite validation, mute/kick/admin permissions, and live-session state must be server-authoritative and audited.
- No client-side grant of creator/admin/moderator privileges, paid entitlements, gift balances, or withdrawal rights.

## Active MEEi `+` menu and existing Go Live route — branch audit

Read-only inspection of `App.tsx` on `feature/meei-product-v6-profile-integration` confirms the existing `+` sheet currently contains exactly these three options:

1. **Create Reel** — closes the sheet, resets the media/caption/profile selection state, and routes to the existing Create tab with the Reels category.
2. **Go Live** — closes the sheet, clears the viewer join-session ID, and sets the existing `LiveBroadcastModal` visible.
3. **Create Post** — closes the sheet, resets the media/caption/profile selection state, and routes to the existing Create tab with the Videos category.

The current **Go Live** action does not open the independent Creator Studio kit. It opens `LiveBroadcastModal.tsx`, which already contains an existing LiveKit-based broadcast/viewer experience. Its creator start path calls the Supabase Edge Function `livekit-control` with `action: "start"`; creator end calls the same function with `action: "end"` and the active session ID (or `"cancel"` before activation). The component also contains existing chat, moderation-role, PK and room-related RPC interactions.

### Integration implication — preserve the working live path

- The approved product destination is Creator Studio Live Setup, but the existing LiveBroadcastModal is not an empty placeholder and must not be discarded or bypassed casually.
- Before changing the Go Live handler, map and test the existing LiveKit start/end lifecycle, viewer join route, chat, moderation, PK, and room RPC contracts. Decide which verified services can be reused behind Creator Studio adapters.
- Do not create a second competing live-session lifecycle or duplicate creator sessions. The eventual Studio flow must connect to the same authoritative session/backend contracts where compatible.
- Keep the existing Create Reel and Create Post handlers byte-for-byte/functionally unchanged during the Go Live routing work. Regression-test all three menu choices.
- This audit did not modify `App.tsx`, `LiveBroadcastModal.tsx`, the `+` menu, Supabase functions/RPCs, or production data.

## Live backend ↔ Creator Studio integration map — branch audit

### Existing trusted LiveKit lifecycle

The active MEEi branch's `LiveBroadcastModal.tsx` and `supabase/functions/livekit-control/index.ts` already implement a multi-step server-backed broadcast lifecycle:

1. **Start request:** creator UI invokes `livekit-control` with `action: "start"`, title, country code/name, and display name. The Edge Function validates the Supabase bearer token with `auth.getUser`, applies the per-action rate limit, validates title/country, prevents a second fresh/publishing session for the same user, creates a uniquely named LiveKit room, and issues a short-lived creator publish token.
2. **Publish and activate:** the client connects to LiveKit. `RoomTracks` waits for the local camera track, then invokes `action: "activate"`. The Edge Function verifies that the authenticated user owns the room and is publishing video before inserting the `live_sessions` row; it returns the authoritative session ID.
3. **Heartbeat:** while the creator is live, the client invokes `action: "heartbeat"` every 30 seconds.
4. **End/cancel:** an activated session is ended through `action: "end"` with its session ID. A room that never activated is cleaned up through `action: "cancel"` with its owner-scoped room name.
5. **Viewer join:** viewer mode invokes `action: "join"` with the session ID and receives a viewer token. Chat membership is established after LiveKit connection; chat, moderation and PK use existing authenticated RPC/Edge Function contracts.

The Edge Function validates the caller's identity and room/session ownership and applies rate limits. However, in the inspected `start` handler, a distinct creator-role/entitlement check is not evident: any authenticated user who satisfies the shown title/country and active-session checks can request a creator token. This is a **release blocker to resolve and test server-side** before the new Creator Studio launch is enabled. Do not treat client-side role flags or hidden buttons as authorization.

### Existing Creator Studio kit boundary

The independent `STUDIO` kit currently exposes a UI callback boundary rather than a streaming service boundary:

- `StudioHomeAndSetupsScreen` collects a title, category, camera facing, filter, camera/mic toggles and selected mode, then calls `onStartFullScreenLive(config)`.
- `CreatorStudioNavigator` stores that config and switches to `FullScreenLiveAndPunishmentScreen`.
- `FullScreenLiveAndPunishmentScreen` currently uses demo viewers, local chat, local follow/moderation state and demo PK/gift data. Its exit callback only returns to the setup screen; it does not end a real backend session.
- The navigator also contains a visible UI-state simulator (Loading/Empty/Error/Permission/Reconnecting). This is a preview/testing control and must not ship as a production creator control.
- The kit config currently does not carry a verified MEEi user/session identity or a server-created Live session ID. The current kit UI therefore cannot be connected to production merely by mounting its navigator.

### Recommended single-session adapter boundary (design only; not implemented)

Build an integration adapter outside the original `STUDIO` source kit. It should own the authenticated calls and expose explicit lifecycle states to the Studio UI:

- `start({title, countryCode, countryName, displayName, mode, category})` → call the existing trusted start endpoint and return room credentials only to the authenticated creator.
- Connect/publish through the supported LiveKit React Native SDK, then activate only after server-verifiable camera publication; return the authoritative `session_id`.
- `heartbeat(sessionId)` → existing heartbeat action.
- `end(sessionId)` / `cancel(roomName)` → existing end/cancel actions, with retry/error handling and a safe exit confirmation.
- Viewer join remains a separate viewer-side route and must never be opened as the creator Studio screen.
- Reuse existing chat, moderation, PK and discovery services only through their verified contracts. Do not create parallel session tables, duplicate room creation, issue client-generated session IDs, or grant client-side moderation/gift privileges.
- Studio setup fields should be mapped deliberately: title and country have existing backend support; category/filter/camera-facing are currently UI-only in the inspected start/activate payload. Do not claim those fields are persisted or enforced until an approved server contract exists.
- Preserve the Studio's approved Espresso + Gold presentation. Add service state and error handling without redesigning the kit's visual components. Remove the preview state simulator from production composition, not by silently changing the original kit repository.

### Creator eligibility / approval-source audit — branch findings

Read-only searches and source inspection of the active MeetApp integration branch found:

- The inspected `livekit-control` `start` path authenticates the Supabase user, rate-limits the action, validates the Live title and country, checks for an existing active session, then creates a LiveKit room and creator publish token.
- That path does **not** visibly check an approved Creator Center application, a creator entitlement, an account-standing flag, or a creator-specific role before issuing the publish token.
- The active Profile account model uses `profiles.account_type` for personal/business account presentation. The inspected app code uses `business` as an account type; there is no evidence in this audit that changing this field to `business` or any client profile field should grant Live creator privileges.
- Existing Live moderation-role RPCs such as `get_live_moderation_role(session_id)` identify the creator by comparing the authenticated user to the owner of an already-existing Live session. This is a **session ownership/moderation role**, not a pre-start creator approval check; it cannot safely serve as the missing eligibility gate.
- Repository searches did not locate a clearly named creator application/approval table, creator status column, or dedicated creator entitlement check in the inspected branch. This is a bounded code/catalog search finding, not proof that no such object exists in every production schema or external service.

**Decision:** Do not invent an eligibility rule from `account_type`, an old `admin` claim, a UI flag, or a client-supplied creator ID. Before enabling Creator Studio Live, identify or approve the canonical server-side source of creator approval and account standing. If no suitable source exists, design a dedicated approval/entitlement record and RLS/RPC/Edge Function contract for review first. That proposal must define who can grant/revoke creator status, audit actor/reason/timestamps, suspension/revocation behavior, and safe handling of an already-active Live when eligibility is revoked. No schema, policy, function or production data change is authorized or made by this audit.

## Executable security-test plan — design stage only

The following matrix is the minimum acceptance suite for a future isolated implementation. It is intentionally a test specification, not runnable SQL or a deployed test. No production data or permissions were touched.

### A. Admin assignment and privilege escalation

| ID | Actor / request | Expected result |
|---|---|---|
| ADM-001 | Anonymous caller attempts to create an admin assignment | Denied; no record created |
| ADM-002 | Authenticated ordinary user attempts self-promotion | Denied; no record created |
| ADM-003 | Caller submits another user's UUID as the granting actor | Ignored/rejected; actor is derived from verified server identity |
| ADM-004 | Legacy JWT contains only `app_metadata.meei_role=admin` | No new scoped Main Admin/Country Admin authority |
| ADM-005 | Active India Main Admin grants Country Admin for country A | Allowed only through trusted server workflow; assignment and audit event commit atomically |
| ADM-006 | Country Admin attempts to grant/revoke any admin role | Denied; no state or audit mutation except security-denial telemetry |
| ADM-007 | Country Admin attempts to expand own country scope | Denied |
| ADM-008 | Admin assignment is revoked, then same still-valid JWT calls privileged endpoint | Denied based on current assignment state |
| ADM-009 | Admin assignment is expired/disabled before request | Denied |
| ADM-010 | Unauthorized user attempts to read admin registry or audit details | Denied by grants/RLS; no private assignment data returned |

### B. Creator application and country-scope authorization

| ID | Actor / request | Expected result |
|---|---|---|
| CRT-001 | User submits application with a forged applicant UUID | Server uses authenticated UUID; forged value has no effect |
| CRT-002 | User attempts to submit pre-approved status/reviewer fields | Fields rejected or ignored; application remains pending |
| CRT-003 | Country Admin A lists/reviews country A application | Allowed if assignment is active |
| CRT-004 | Country Admin A requests country B application by list, direct ID, or modified request country | Denied; no cross-country data leak |
| CRT-005 | Country Admin A tries to approve a country B creator by guessing creator UUID | Denied at server and database boundary |
| CRT-006 | Country Admin attempts to approve own application | Denied |
| CRT-007 | India Main Admin reviews an application in any supported country | Allowed within explicit Main Admin permission |
| CRT-008 | User changes profile country after approval | Creator entitlement does not silently transfer; re-review required |
| CRT-009 | Rejected/suspended/revoked creator attempts a privileged Creator action | Denied; no creator token or live session issued |
| CRT-010 | Two admins concurrently decide the same pending application | Exactly one valid transition; the other receives a conflict/no-longer-pending response |

### C. LiveKit start/activate authorization regression

| ID | Actor / request | Expected result |
|---|---|---|
| LIVE-001 | Authenticated non-approved user calls existing `livekit-control` `start` | Denied before room creation and before publish-token issuance |
| LIVE-002 | Approved creator calls `start` with valid title/country | Existing lifecycle preserved; only eligible creator can receive publish token |
| LIVE-003 | Creator is suspended/revoked after `start` but before `activate` | Activation denied; pending room/token cleanup follows safe cancellation path |
| LIVE-004 | User tries `activate` for another creator's room | Denied by owner check and creator eligibility check |
| LIVE-005 | Creator loses eligibility during an active session | Defined revocation policy is enforced; session is ended/blocked server-side and audit event recorded |
| LIVE-006 | Duplicate start, heartbeat, join, end and cancel regression cases | Existing ownership, rate-limit, unique-session and cleanup behavior remains intact |
| LIVE-007 | Viewer join request is submitted as a creator action or without a valid session | Denied; viewer route remains distinct from Creator Studio start |
| LIVE-008 | App/client sends fake creator flag, role, country authority or entitlement | Ignored; server registry and verified identity are authoritative |

### D. Audit integrity, privacy and failure handling

| ID | Scenario | Expected result |
|---|---|---|
| AUD-001 | Successful role grant/revoke or Creator decision | State change and append-only audit event commit in one transaction |
| AUD-002 | Audit insert fails during privileged state change | Entire transaction rolls back; no unaudited privilege/state change |
| AUD-003 | Client attempts audit UPDATE/DELETE | Denied |
| AUD-004 | Caller attempts to read internal reviewer notes or other applicants' private fields | Denied unless explicitly authorized |
| AUD-005 | Privileged request is denied | Stable error code and correlation ID; no token/secret/private notes in response |
| AUD-006 | Concurrent role revocation and privileged operation | Serialization/transaction rules ensure no privilege is granted from stale assignment state |
| AUD-007 | Logs are inspected for secrets | No bearer token, service-role key, password, OTP or recovery secret appears |
| AUD-008 | Service-role credential scan of mobile bundle and repository | No service-role credential present in client artifacts or source |

### Test execution gates

1. Build the implementation in an isolated integration copy/branch only after the schema and API contracts are reviewed.
2. Use disposable local/test project data and synthetic accounts; never run destructive security tests against production users or live rooms.
3. Add database tests for RLS/grants/transaction behavior, Edge Function tests for authenticated actor/scope/state transitions, and client integration tests for navigation and safe error handling.
4. Run positive and negative tests, including forged UUIDs, stale tokens, revoked assignments, race conditions, cross-country IDOR attempts and rollback-on-audit-failure.
5. Verify existing LiveKit lifecycle regression tests before considering any rollout. Do not replace the current start/activate/heartbeat/join/end/cancel flow.
6. Production deployment remains a separate approval step after test evidence, review and rollback plan. CI green alone is not authorization to deploy.

## Proposed Admin provisioning and Creator decision workflow — review draft only

This section turns the RBAC findings into an operationally safer proposal. It is design documentation only: **no SQL migration, Edge Function, admin assignment, JWT metadata, or production configuration was changed.**

### 1. Authoritative role registry

Prefer a private, server-only role registry for the new scoped authority rather than overloading the legacy global `app_metadata.meei_role = 'admin'` claim.

Illustrative logical records (final names/schema to be reviewed):

- **Admin assignment:** immutable assignment ID, authenticated user UUID, role (`india_main_admin`, `country_admin`, or separately permissioned employee role), country scope for Country Admin, active/revoked status, granted-by UUID, granted-at, revoked-by UUID, revoked-at, reason and optional expiry/review date.
- **Admin audit event:** append-only event ID, actor UUID, target admin UUID, action, prior/new role and scope, reason, request/correlation ID, server timestamp. Never allow client update/delete.
- **Creator application:** applicant UUID, requested country, submitted fields, status, timestamps and review state.
- **Creator eligibility:** creator UUID, approved country/scope, status, decision metadata, standing/suspension state and optional review/expiry fields.
- **Creator decision audit:** append-only decision and status-change history with actor, reason, prior/new state, timestamp and request/correlation ID.

Keep these records in a non-exposed schema where supported. No direct `anon` or `authenticated` table writes; do not expose internal notes or admin assignments through profile APIs. A user must never be able to write their own role, approval, scope, status, reviewer, or audit fields.

### 2. Bootstrap the first India Main Admin safely

There is a circular trust problem if the app lets someone create the first Main Admin. Do not solve it with a public signup screen, a client-side flag, a hard-coded email, or the legacy global admin claim.

Proposed controlled bootstrap:

1. Agree on the first Main Admin identity through an out-of-band owner-controlled verification process. Do not store passwords, OTPs, or recovery secrets in the app database or GitHub.
2. A trusted operator with access to the Supabase project performs a one-time, reviewed provisioning operation using the service-role Admin API or an audited operator-only migration/runbook. No service-role key is shipped to the Android app, browser bundle, or repository.
3. Record the bootstrap actor/source, target user UUID, role, timestamp, reason/ticket and approval evidence in an immutable audit event. If no distinct operator identity exists, record that limitation and require a second-person review before granting access.
4. Immediately verify the assignment by reading it back through a server-only path; verify that a normal user cannot read, alter, or impersonate it.
5. Remove/rotate any temporary operator credentials and record the change. Do not silently convert every existing `meei_role=admin` user into India Main Admin.

The first Main Admin can then provision/revoke Country Admins through the scoped workflow. A Country Admin cannot create or modify any admin assignment.

### 3. Request and decision flow

- Applicant submits a Creator application; the server derives applicant UUID from the verified access token and ignores any client-supplied applicant/creator UUID.
- Requested country is normalized and validated server-side. The applicant cannot self-approve or modify review fields.
- Server lists only applications within the current admin's authority: India Main Admin may review all countries; Country Admin may review only their exact assigned country.
- On approve/reject/suspend/revoke, the server re-reads the active admin assignment at decision time, validates scope, checks allowed state transition, and writes the new state plus append-only audit event in one transaction.
- Country transfers require explicit re-review/approval in the destination scope; changing a profile country must not silently transfer creator entitlement.
- Employees receive no Creator decision authority unless a future permission matrix explicitly grants a narrow capability. Read-only support access must not imply approval powers.

### 4. Server/API boundary

Suggested server-only endpoints (names illustrative): `admin-control` for assignments and `creator-approval-control` for applications/decisions. These are not implemented.

- Edge Function validates the Bearer token with `auth.getUser` and derives actor UUID from the verified user.
- Service-role credentials remain server-side only. The function calls narrowly scoped database routines that re-read the current assignment and enforce role + country scope.
- Any service-role RPC must not trust an arbitrary actor UUID supplied by an untrusted client. Only the trusted Edge Function may invoke it; database grants must deny direct execution to `anon` and `authenticated`.
- Each state-changing routine performs authorization and the state transition atomically, then appends its audit event in the same transaction. Avoid separate check-then-write steps that permit race conditions.
- Do not use stale JWT role claims as the sole authority for revocation-sensitive decisions. Query current assignment state on every privileged operation.
- Use stable, non-sensitive error codes; never return private admin notes, other applicants' personal data, or internal assignment details to unauthorized callers.

### 5. Account security and operational controls

- Require strong authentication and MFA for privileged admin accounts where supported; define recovery and lost-device handling before launch.
- Review Main Admin and Country Admin assignments periodically; expire or revoke access promptly when employment/authority ends.
- Require reason codes for grant, scope change, suspension and revocation; alert/log unusual privileged actions and repeated denied attempts.
- Prevent self-approval of one's own Creator application. For high-impact actions such as granting another Main Admin, consider two-person approval and a cooling-off period.
- Define break-glass access separately, time-limit it, alert on every use and audit its post-incident review.
- Keep logs free of access tokens, service-role keys, OTPs, passwords and unnecessary personal information.

### 6. Acceptance tests before any implementation is enabled

- No client, anonymous request, normal authenticated user, or employee can create/promote/re-scope/revoke an admin assignment.
- A legacy `meei_role=admin` claim alone grants no Country Admin or India Main Admin authority in the new workflow.
- Only the bootstrapped Main Admin can grant/revoke Country Admin assignments; Country Admin cannot grant roles or expand their scope.
- Country Admin for country A cannot list, read, approve, reject, suspend or revoke country B applications/creators, including by changing request-body country or creator UUID.
- A Country Admin cannot approve their own Creator application.
- Revoked admin access is denied on the next privileged server request even if the user's access token has not yet expired.
- Every successful and denied privileged decision has a correlation ID and appropriate security event; every state change has an immutable actor/reason/timestamp audit record.
- Concurrent decisions cannot double-approve or overwrite a newer state; database transaction and unique constraints protect state transitions.
- RLS and grants prove users can read only their own permitted application/status fields and cannot read internal notes, admin assignments or audit records.
- Service-role credentials are absent from app bundles, source control, client logs and responses.

**Decision required before implementation:** confirm the Main Admin bootstrap identity/verification process and whether high-impact Main Admin grants require two-person approval. Until those governance decisions and the schema/API review are complete, keep this as a proposal and keep production Creator Go Live blocked.

## Live Supabase Admin/RBAC and deployed LiveKit verification — 2026-12-07

Read-only checks were performed against the connected Supabase project and the active `livekit-control` deployment. No schema, policy, function, user metadata, or production data was changed.

### Existing admin authority found

- The live database has `public.is_meei_admin()`. Its current definition returns true only when the verified JWT `app_metadata.meei_role` equals `admin`.
- The inspected `supabase_post_reports_admin_queue_setup.sql` documents that this claim must be assigned/removed only by a trusted server using the Supabase service-role Admin API; it explicitly provides no client-side admin promotion function.
- `public.review_post_report(...)` independently checks the same global `meei_role = admin` claim before triaging reports.
- A catalog search of `public` and `private` found no dedicated Country Admin / Main Admin / employee-role / admin-assignment / creator-eligibility tables or matching role/permission columns. The only creator-named private table found was `private.creator_global_live_boosts`, which records boost state and is not an approval/entitlement source.
- The relevant admin policy found in the catalog is the global admin read policy for `public.post_reports`; no country-scoped Creator approval policy or workflow was found in the searched schemas.
- The only matching auth.users trigger in the catalog search was unrelated phone-change contact-lookup invalidation. No database trigger was found that provisions admin metadata.
- The GitHub SQL setup says trusted service-role assignment is the provisioning route, but the current audit did not identify a controlled Main Admin/Country Admin assignment registry or an auditable operator workflow. A global claim alone cannot prove which human granted it or what country scope it should carry.

**Conclusion:** the existing global MEEi admin claim is a useful authentication/authorization primitive for the existing post-report workflow, but it is not a Country Admin / India Main Admin RBAC system and must not be reused as if it were one. Any current manually assigned `meei_role=admin` must not be treated as India Main Admin by default.

### Deployed LiveKit Edge Function — verified source

- Supabase reports `livekit-control` as `ACTIVE`, deployment version **14**, with `verify_jwt=false`.
- Despite gateway JWT verification being disabled, the deployed function manually requires a Bearer token and validates it with `authClient.auth.getUser(jwt)` before processing actions. Preserve this explicit authentication if the gateway setting is ever reviewed; do not mistake `verify_jwt=false` for anonymous access being safe by itself.
- The deployed `start` action validates title/country input, rate-limits the action, prevents a duplicate active Live session, creates a LiveKit room, and issues a creator publish token. **It does not check a creator application, creator approval, creator standing, creator country authorization, or an admin-granted creator entitlement before room creation/token issuance.**
- The deployed `activate` action verifies room ownership prefix and that the authenticated creator is publishing video, then creates/returns the `live_sessions` row. **It also does not re-check creator approval or standing.**
- The active deployment source was retrieved read-only and inspected. The corresponding branch file `supabase/functions/livekit-control/index.ts` has the same missing creator-approval checks in its `start` and `activate` paths.
- Therefore the previously identified creator-approval gap is confirmed in both the currently active deployment and the audited branch source, not merely inferred from an incomplete source search.
- The deployed function also supports separate viewer `join`, creator `heartbeat`, `end`, and `cancel` actions. Any future Studio adapter must preserve these trusted lifecycle boundaries and add approval checks before publish credentials and again before activation.

### Release consequence

**Production Creator Studio Go Live must remain blocked** until an authoritative creator eligibility source and a separately scoped, auditable admin assignment/decision workflow are implemented and verified. The existing global admin claim is insufficient. Do not change the deployed function, its JWT gateway setting, the database, or existing Live UI as part of this audit.

## Proposed Creator Approval and authorization design — review draft only

This is an architecture proposal, **not** a deployed schema or an approved production change. It intentionally does not assume that a creator approval table or role source already exists.

### 1. Separate account identity, creator approval, and admin authority

These are three different concepts and must not be conflated:

- **MEEi account:** authenticated Supabase user identity. A personal/business `profiles.account_type` value is profile presentation/account classification, not creator permission.
- **Creator eligibility:** a server-managed approval/standing record attached to the immutable authenticated user UUID. Suggested lifecycle: `pending`, `approved`, `suspended`, `rejected`, `revoked`. Only `approved` and currently in-good-standing accounts may start a new creator broadcast.
- **Admin authority:** separately assigned, server-verified authority to review applications or change creator standing. An old/general `admin` claim must not automatically mean India Main Admin or unrestricted global authority.

Do not use client profile fields, user-editable `user_metadata`, public User ID, country text submitted by the client, or a hidden UI button as authorization. A signed-in identity alone is not Creator approval.

### 2. Proposed logical records (names illustrative; no SQL generated)

| Record | Purpose | Required controls |
|---|---|---|
| Creator application | User's request, submitted details, requested operating country, status and timestamps | Applicant can create/read their own request; cannot approve or edit decision fields |
| Creator eligibility | Current authoritative decision, approved scope/country, status, decision time, expiry/review fields if adopted | No direct client writes; trusted server/admin workflow only |
| Admin assignment | Admin user UUID, role, allowed country scope, active/revoked state | Provisioned only by trusted Main Admin workflow; no self-assignment |
| Creator decision audit | Append-only application/approval/rejection/suspension/revocation events, actor, reason, prior/new state and timestamp | No client update/delete; immutable audit history |

The final schema, indexes, retention, RLS and grants require a separate reviewed migration proposal. Keep privileged assignment/decision records in a non-exposed schema where practical; exposed tables must have RLS and least-privilege grants. Do not create a public read policy for internal review notes or admin records.

### 3. Admin scope and approval workflow

- **India Main Admin:** explicitly provisioned global authority; can review/approve/reject/suspend/revoke creator access across countries and assign/revoke scoped Country Admins.
- **Country Admin:** can review and decide only applications whose server-verified requested/assigned country is within that admin's active scope. Cannot appoint another admin, expand their own scope, or act globally.
- **Employee/support roles:** no Creator approval authority unless a separate narrowly scoped permission is explicitly granted.
- A decision must capture actor UUID, actor role/scope at decision time, creator UUID, decision, reason code and human-readable reason, timestamp, and correlation/request ID.
- Approval must be explicit and auditable. Application submission never grants Creator access automatically. Rejection, suspension, and revocation must have defined reason handling and appeal/re-review policy before UI release.
- Country changes must not silently move a creator's approval scope. Require a reviewed transfer/re-approval workflow.
- The admin UI is only a request surface. Every decision must be re-authorized on the server against current admin assignment and country scope.

### 4. Live-start enforcement contract

Before creating a LiveKit room or issuing any creator publish token, the trusted `livekit-control` start handler must:

1. Validate the Supabase access token with `auth.getUser` and derive the user UUID from that verified result.
2. Load current creator eligibility and account standing from the authoritative server-side source (not from a request-body role, JWT user metadata, or cached client state).
3. Require status `approved`, no suspension/revocation, any required country scope match, and any required age/safety/account-standing checks.
4. Apply rate limits and existing active-session/duplicate-start protections.
5. Only then create the LiveKit room and issue a short-lived publish token; do not create orphan rooms for denied users.
6. Re-check eligibility at activation before writing the public `live_sessions` record, so approval revoked between start and camera publication cannot become discoverable.
7. Keep the current server ownership checks, camera-publication verification, heartbeat, end and cancel protections.

A denied request should return a stable, non-sensitive error code (for example `CREATOR_APPROVAL_REQUIRED`, `CREATOR_SUSPENDED`, or `CREATOR_COUNTRY_SCOPE_MISMATCH`) without exposing internal review notes. The app may route the user to an application/status screen, but the server remains authoritative.

### 5. Revocation, active sessions, and operational safety

- New starts must fail immediately after a suspension/revocation is committed.
- For an already-active Live, the policy must explicitly define whether revocation ends it immediately or allows a short controlled shutdown. The safer default for serious safety suspension is server-side termination/revocation of publish capability; do not rely on the creator app to cooperate.
- Record the reason and server action, revoke/expire creator room credentials where supported, end the session through the trusted server workflow, and ensure viewers are moved to a safe ended state.
- Handle concurrent approval changes and start/activate requests transactionally or with a final authoritative eligibility check; avoid a check-then-act race.
- Do not delete historical creator decisions or Live records when access is revoked.

### 6. Required security and acceptance tests

- Unauthenticated caller cannot request a creator token.
- Authenticated ordinary user with no application/approval is denied before room creation.
- Pending, rejected, suspended, revoked, expired (if expiry is adopted), and country-mismatched creators are denied.
- Approved creator in the correct scope can start; client-forged role, account_type, country, public ID, or creator UUID cannot elevate access.
- Country Admin cannot approve another country, appoint admins, or change their own scope.
- Only explicitly provisioned India Main Admin can perform global decisions and Country Admin assignment.
- Approval revoked between start and activate prevents activation/discovery and cleans up the provisional room.
- Approval revoked during Live follows the documented termination policy.
- Duplicate concurrent starts, retries, network loss and Edge Function errors do not create duplicate active sessions or orphaned publish rights.
- Every decision and privileged action is attributable and immutable in the audit trail.
- RLS tests prove applicants cannot read other applications, alter decision records, grant themselves eligibility, or read internal admin notes.

**Release gate:** Creator Studio may be integrated as a UI preview before this is complete, but the production Go Live action must remain unavailable/fail-closed until the authoritative approval source, server-side checks, admin scopes, revocation behavior, migration/RLS review, Edge Function deployment verification, and negative/positive tests are complete.

### Integration gates still open

- Confirm the exact creator eligibility rule and enforce it in the server-side `start` action, with negative tests for ordinary authenticated users and positive tests for eligible creators.
- Inspect/deploy-state-verify the active Edge Function version and matching SQL/RLS/RPC definitions before changing any contract; this code audit alone does not prove the production deployment matches the branch.
- Verify camera/microphone permission denial, no-video activation rejection, duplicate-start conflict, network loss/reconnect, heartbeat expiry, end/cancel cleanup, viewer join, and two-account creator/viewer behavior on physical Android devices.
- Verify whether PK/Audio Room/Private Audio Room/Punishment PK UI actions have authoritative backend equivalents before exposing them as production actions. Demo-only controls must remain disabled or clearly unavailable until their backend contracts are ready.
- Do not modify production Supabase, deploy functions, change `App.tsx` routing, or edit the original `STUDIO` repository as part of this documentation audit.

## Security and test gates before Profile connection

- Verify identity/session binding and owner-only creator controls.
- Verify host, moderator, guest, and viewer permissions server-side; test unauthorized and cross-room actions.
- Verify private five-digit invite generation, entropy, expiry, single-use/replay rules, rate limits, room membership checks, and no public discovery leakage.
- Verify PK request state machine, server expiry, reject/accept races, duration enforcement, disconnect handling, and participant eligibility.
- Verify chat authorization, message persistence/realtime delivery, block/mute behavior, abuse controls, and moderation audit trail.
- Verify live publish/playback permissions, reconnect, host termination, viewer count source, and cleanup of abandoned sessions.
- Verify audio-room seat assignment, raise-hand queue, guest transitions, and private-room isolation.
- Verify no demo identities, sample IDs, fixed invite codes, preview viewer counts, or simulator controls can reach production.
- Run TypeScript, lint/tests where configured, Expo export, Android build, and physical-device regression tests. A passing typecheck alone is not proof of runtime/live functionality.

## Current decision

Creator Studio is **audited at source/document level only** and is **not ready to connect to the Profile or ship**. The next safe step is to keep the original `STUDIO` repository untouched, create a separate integration working copy with corrected file layout, then validate the UI kit and define authenticated backend contracts before any Profile route is added.

## Related Profile integration boundary

- The standard Profile and Creator Center readiness work remains on PR #40 in `merlinbigolive/MeetApp`.
- Creator Center's original UI remains frozen and must not be changed as part of Creator Studio work.
- The Profile-level Creator Studio entry is a separate future item, preferably adjacent to the existing Creator Center entry in the Profile-level Settings/navigation area, not inside Creator Center.
- PR #40 remains Draft/Open/Unmerged. Do not merge without the user's explicit authorization.
- No production Supabase schema, RLS, grants, data, storage, payments, or payouts were changed by this audit.


## Isolated Creator Studio integration-copy compatibility audit — 2026-12-07

This is a read-only comparison of the original `merlinbigolive/STUDIO` `main` snapshot and the active MEEi integration branch. The original STUDIO repository remains untouched.

### Confirmed source-layout and dependency blockers

- The original kit's `package.json` declares Expo SDK 54, React 19.1.0, React Native 0.81.5, Reanimated ~4.1.0, safe-area-context ~5.0.0, and Worklets 0.5.1.
- The kit package does **not** declare `@livekit/react-native`, `livekit-client`, `expo-camera`, or an equivalent camera/microphone capture permission dependency. It is a UI preview, not a configured broadcast client.
- The root `App.tsx` imports `./src/navigation/CreatorStudioNavigator`, but the checked-in navigator is at repository root.
- `CreatorStudioNavigator.tsx` imports `../theme/creatorStudioTheme`, `../types/creatorStudio`, `../screens/StudioHomeAndSetupsScreen`, and `../screens/FullScreenLiveAndPunishmentScreen`; the actual source files are at repository root.
- `StudioHomeAndSetupsScreen.tsx` imports demo data, theme, types and primitives from nested `../data`, `../theme`, `../types`, and `../components` paths, but those files are also at root in the original repository snapshot.
- `FullScreenLiveAndPunishmentScreen.tsx`, `StudioPrimitives.tsx`, and `ViewerProfileAndManageModals.tsx` likewise rely on the README-described nested layout that is absent from the actual Git tree.
- The preview navigator exposes the UI-state simulator and demo defaults; these must not be exposed in the production composition. The private room's fixed sample code and demo identities/counts must never be used as live service data.

### Safe isolated-copy plan (not yet created)

1. Create a dedicated working branch from the verified MEEi integration branch head; do not modify the existing feature branch or PR #40.
2. Copy the original Studio files into a clearly isolated `src/creator-studio-kit/` subtree, recording the exact upstream commit and per-file blob hashes.
3. Normalize import paths only in the copied files. Keep the upstream `STUDIO` repository and source files unchanged.
4. First prove the copied UI compiles against the host MEEi Expo dependency set. Do not add or upgrade packages blindly; inspect the host lockfile and native Expo compatibility before any dependency change.
5. Separate the UI kit from production services through typed adapter interfaces. Demo data, preview simulator controls, hard-coded invite codes and local-only moderation/chat must be excluded from the production composition.
6. Do not wire the Go Live route or issue LiveKit credentials during this compatibility stage. Creator eligibility, scoped admin authorization, start/activate checks, lifecycle cleanup and security tests remain hard release gates.
7. Compare copied visual source and theme tokens against upstream hashes and run UI regression checks to prove the approved Dark Espresso + Gold appearance is unchanged.

### Host app compatibility boundary

- The host MEEi app already contains the existing LiveKit lifecycle in `LiveBroadcastModal.tsx` and `supabase/functions/livekit-control`. The integration copy must adapt to those existing contracts only after they are mapped and secured; it must not create a second broadcast lifecycle.
- A UI-only compile check cannot prove camera permission behavior, LiveKit publishing, viewer playback, reconnect, moderation, PK, audio-room or private-room security.
- The host dependency graph and native build configuration must be checked before selecting the exact SDK versions or adding any native modules.
- The original Creator Studio UI design and Creator Center UI remain frozen. No UI redesign, Creator Center edits, production database change, Edge Function deployment, APK build, or PR merge is part of this compatibility audit.

**Current result:** isolated-copy implementation is not yet started. The confirmed path mismatch and missing streaming/capture dependencies are blockers that must be addressed in a separate working branch and validated by CI before any app route is connected.

## Isolated Creator Studio copy CI and dependency audit — 2026-12-07

- Isolated branch: `audit/creator-studio-isolated-copy`.
- TypeScript check on copy-fix commit `7248bd14cc186ae863d97a97e980e1d079ec4805`: PASS (GitHub Actions run `47699715295`).
- Re-run after adding isolated-branch dependency audit trigger, commit `acba67bb6e15e45e389fff7aff7eb0bde52c3208`: TypeScript PASS (run `47699954689`).
- Dependency audit workflow completed (run `47699954696`; report artifact ID `16008248569`).
- npm audit result for the host MEEi dependency graph: 27 advisories total — 21 moderate, 6 high, 0 critical. Direct affected dependencies reported include `@config-plugins/react-native-webrtc`, `babel-preset-expo`, `expo`, `expo-router`, `react-native`, and `react-native-reanimated`; remaining reported packages are transitive dependencies including `postcss`, `query-string`, `image-size`, `tar`, `glob`, and `minimatch`.
- The isolated Creator Studio source imports only existing host dependencies (`react`, `react-native`, `react-native-safe-area-context`, `@expo/vector-icons`) plus its own relative modules. No new runtime dependency was introduced by this source copy.
- The audit job is a report generator and exits successfully even when advisories exist. A green workflow does NOT mean the dependency tree is vulnerability-free.
- No `npm audit fix`, forced upgrades, Expo/RN version changes, lockfile replacement, or production changes were made. Remediation requires a separate SDK 54-compatible dependency-by-dependency plan and full native/CI regression; do not blindly accept the audit tool's suggested major-version upgrades.
- CI validates TypeScript only. It does not establish that the copied preview UI has been rendered or tested on Android, and the preview app remains unmounted from the active MEEi app.
- Source parity check: all nine copied upstream source files (App, navigator, two screens, two components, types, theme, demo data) match the original `STUDIO/main` content exactly after accounting only for the preview App relative-path normalization and the missing `VIDEO_FILTERS` import fix. No UI/theme/layout source changes were introduced.

## Typed Creator Studio adapter contract — design-only, 2026-12-07

- Added `src/creator-studio-kit/adapters/creatorStudioAdapter.ts` on the isolated branch. It defines TypeScript-only contracts for creator-access preflight, public video-Live start, post-publication activation, heartbeat, activated-session end, and unactivated-room cancellation.
- No implementation, Supabase client calls, LiveKit connection, UI callbacks, or active app route were added. The contract is not imported by `App.tsx` or `LiveBroadcastModal.tsx`.
- The authenticated Supabase session is the only identity source. Adapter inputs intentionally do not accept user IDs, creator role flags, public IDs, country-admin/main-admin claims, or client entitlement flags.
- Preflight access is UX-only. The server must independently enforce creator approval and account standing on both start and activation. Existing deployed `livekit-control` currently lacks those checks, so no adapter implementation may be enabled yet.
- Existing lifecycle mapping remains: `start` creates a creator room/token; LiveKit SDK confirms camera publication; `activate` creates/returns the authoritative `live_sessions.id`; heartbeat refreshes it; `end` closes activated sessions; `cancel` cleans up an unactivated room. No second session table or client-generated session ID.
- Only the existing public video-Live lifecycle is represented as startable. Existing 1v1 PK is an action on already-live sessions, not a separate verified pre-live start lifecycle. Multi PK, public/private Audio Room, and 5-digit private invite flow are not verified server-authoritative production capabilities and remain blocked.
- Setup category, camera facing, filter, and local camera/microphone toggles are explicitly marked as UI/SDK presentation inputs; current inspected Edge Function does not persist or enforce them.
- The Creator Studio preview UI's local state simulator and demo-only viewer/chat/gift/moderation data remain preview-only. Production wrapper must not ship the simulator or imply demo actions are server-backed.
- This is a contract/design milestone only: no `App.tsx`, `LiveBroadcastModal.tsx`, plus-menu action, Creator Center, original `STUDIO` repository, Supabase function/schema/policy, production data, APK, or PR merge changed.
