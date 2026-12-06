# MEEi Creator Authorization & Scoped Admin — Review-Only Design

**Status:** proposal for review only; not an approved schema, migration, policy, RPC, Edge Function, or production change.

**Scope:** secure creator eligibility for the existing LiveKit video-Live lifecycle and establish a separate, auditable India Main Admin / Country Admin authority model. This document does not authorize enabling Go Live, changing the app UI, or changing production Supabase.

## 1. Non-negotiable boundaries

- Authentication answers who is signed in. Creator approval answers whether that account may broadcast. Admin authority answers who may make approval decisions. These are separate facts.
- Profile account type, public user ID, client state, email domain, user-editable metadata, and client-supplied country are not authorization sources.
- The existing livekit-control start and activate actions remain the single LiveKit lifecycle. Add server-side checks only after approval; do not create a parallel live-session table or alternate token issuer.
- Every privileged decision must be server-side, scope-checked, attributable, timestamped, and auditable.
- Creator Studio UI preview can be reviewed independently, but production Go Live remains fail-closed until every release gate passes.
- No Creator Center UI change, original STUDIO repository change, payment/payout change, or PR #40 merge is included.

## 2. Recommended conceptual records (not SQL)

Names are illustrative. Final naming, columns, indexes, retention, RLS, grants, and migration shape require a separate review.

### creator_applications
One application per applicant/account lifecycle, with controlled resubmission.

Suggested fields:
- immutable application ID and authenticated applicant user ID
- applicant-declared country plus server-validated country code where the product has a trusted source
- status: submitted, under_review, approved, rejected, withdrawn
- submitted/updated timestamps
- private reviewer-only notes kept separate from user-visible decision reason
- version or concurrency token to prevent stale reviewer decisions

Applicants may create and read only their own permitted application fields. They must never write status, reviewer identity, approval timestamps, or internal notes.

### creator_eligibility
The current authoritative grant/standing for broadcasting.

Suggested fields:
- creator user ID (unique current grant per account, or carefully versioned grant model)
- status: approved, suspended, revoked, expired (expiry only if product policy adopts it)
- approved country/scope and effective dates
- source application and decision ID
- approving authority ID and decision timestamp
- suspension/revocation reason code, actor and timestamp
- optional policy version and re-review date

Only trusted server-side decision code may insert/update this record. The client cannot read internal enforcement metadata or write eligibility. Historical decisions remain after revocation.

### admin_assignments
A separate registry for scoped administrative authority.

Suggested fields:
- admin user ID
- role: india_main_admin or country_admin
- country scope: IN for India Main Admin; one explicit ISO country code for Country Admin
- status: active, suspended, revoked
- grantor, grant reason, effective time, expiry/review time
- revocation actor/reason/time and immutable assignment history

Do not map the old global meei_role=admin claim to either role. That existing claim is not proof of India Main Admin authority. Do not use user-editable metadata. A signed JWT claim may be a short-lived optimization only; every high-impact decision must resolve current active assignment and scope server-side.

### creator_decision_audit
Append-only event record for every application, eligibility, and admin action.

Suggested fields:
- event ID, target user/application/assignment, action and before/after state
- authenticated actor ID and resolved active role/scope
- reason code and required human-readable rationale
- server timestamp, request/correlation ID, policy version
- optional second approver reference for high-impact actions if that safeguard is approved

No client insert/update/delete. Restrict reads to authorized audit reviewers. Do not store identity documents or sensitive evidence in general audit rows; use a separately protected evidence workflow with strict retention and access logging if identity verification is later required.

## 3. Authority and country-scope rules

| Actor | Review applications | Approve/suspend/revoke creators | Appoint Country Admins | Appoint/revoke India Main Admin |
|---|---|---|---|---|
| Applicant / ordinary user | Own status only | No | No | No |
| Country Admin | Assigned country only | Assigned country only | No | No |
| India Main Admin | All supported countries | All supported countries | Yes, with explicit country scope | Not self-service; separately controlled bootstrap/governance |
| Service-role backend | Executes validated decisions | Executes validated decisions | Executes validated assignments | Executes only approved out-of-band process |

Additional rules:
- A Country Admin cannot change their own scope, approve their own creator application, grant themselves eligibility, or act outside their assigned country.
- An admin cannot approve or alter their own creator eligibility. A different authorized reviewer is required.
- A Country Admin cannot appoint another admin or promote themselves.
- India Main Admin assignment is a high-impact bootstrap operation. Recommended safeguard: out-of-band identity verification, MFA, and two-person approval with independent audit. This is a recommendation, not an implemented or user-approved rule.
- Country must come from a trusted server-side source or a validated application field subject to review; a request body's country string alone must never grant scope.
- If a creator changes country, require controlled re-review/transfer. Do not silently carry a country-scoped approval into another jurisdiction.

## 4. Server-side authorization flow

### Creator application and review
1. Authenticated user submits an application through a narrowly scoped server endpoint.
2. Server binds applicant identity from validated Supabase JWT; ignores any supplied applicant user ID.
3. Reviewer endpoint resolves actor's current admin assignment from the database, verifies active status and country scope, and checks separation-of-duties rules.
4. Decision is transactional: validate application version/status, update authoritative eligibility, append audit event, and record reviewer identity.
5. Return only the user-appropriate decision result. Never expose internal reviewer notes.

### Existing LiveKit start
Before room creation or creator token issuance:
1. Validate bearer token using existing auth.getUser path.
2. Resolve current creator_eligibility row for authenticated user from trusted server-side storage.
3. Require approved status, active effective dates, no suspension/revocation/account restriction, and valid country policy.
4. Enforce one active/provisional room per creator atomically, preserving current rate limits and duplicate-session protections.
5. Only then create the LiveKit room and short-lived creator publish token.
6. Do not accept client-supplied creator ID, role, entitlement, approval status, country-admin role, or main-admin claim.

### Existing LiveKit activate
Re-check current eligibility immediately before creating/returning live_sessions. This closes the approval-revoked-between-start-and-activate gap. Also verify authenticated owner, expected room ownership, and actual publisher state as the existing lifecycle requires.

### Heartbeat and end
- Heartbeat remains bound to authenticated session owner and active session.
- End/cancel remains owner-bound and idempotent. If eligibility is revoked during an active broadcast, enforce the approved revocation policy through a trusted server action; never rely on the app to cooperate.
- Keep audit/session history; do not erase evidence when access is revoked.

### Revocation policy decision required
Product owner must choose and document one rule for active sessions:
- Immediate termination: revoke creator grant, invalidate further publish/renewal, end active session and notify viewers; or
- Graceful short shutdown: allow a tightly bounded server-controlled wind-down, while blocking new sessions and token renewals.

Default security recommendation is immediate termination for suspension or serious account restriction, with any graceful exception explicitly time-limited and server-enforced. No policy has been selected or implemented.

## 5. RLS, RPC, and service-role boundaries

- Enable RLS on all application, eligibility, assignment, and audit records.
- Applicant policies must be owner-scoped and field-limited through safe views or RPCs; applicants cannot update decision fields.
- No direct client INSERT/UPDATE/DELETE on eligibility, admin assignments, or audit events.
- Admin operations should go through narrow server-side Edge Functions or carefully designed SECURITY DEFINER RPCs with fixed search_path, explicit auth.uid() checks, least-privilege grants, and no caller-controlled actor ID.
- Service-role key remains server-only. Never embed it in app, logs, error payloads, or client-visible config.
- Avoid broad service-role convenience endpoints. Validate action, target, country, current assignment, separation of duties, and state transition on every request.
- Audit events are append-only for application roles. Corrections use compensating events, not edits/deletes.
- Add rate limits to application submission, reviewer decisions, admin assignment, and token issuance. Log denied high-risk attempts without leaking whether another user's application exists.

## 6. Required state and race-condition behavior

- Concurrent reviewer decisions: only one state/version transition succeeds; stale reviewer gets conflict and must reload.
- Concurrent Live starts: at most one provisional/active room per creator.
- Approval revoked after start but before activate: activation denied; provisional room/token cleaned up.
- Approval revoked during active Live: selected revocation policy executes server-side.
- Duplicate end/cancel/heartbeat retries: idempotent and owner-bound.
- Country reassignment: old scope cannot approve after transfer; active grant is reviewed against new country.
- Admin suspension/revocation: new privileged actions fail immediately after authoritative lookup; cached claims cannot preserve access.
- Edge Function outage or database lookup failure: fail closed; do not issue a creator token.

## 7. Security acceptance test matrix

| Test | Expected result |
|---|---|
| Anonymous start | Denied; no room/token created |
| Authenticated ordinary user, no application | Denied before room creation |
| Pending/rejected/revoked/suspended creator | Denied |
| Expired grant (if expiry policy adopted) | Denied |
| Account restricted | Denied |
| Approved creator in correct scope | Allowed through existing lifecycle |
| Client forges account type, role, country, user ID or approval flag | No privilege change |
| Country Admin targets another country | Denied and audited |
| Country Admin tries appointing admin | Denied and audited |
| Admin tries approving own creator application | Denied and audited |
| Inactive/revoked admin assignment | Denied even if old JWT claim remains |
| Approval revoked between start and activate | Activate denied; provisional room cleaned up |
| Approval revoked during active Live | Selected server-side termination policy executed |
| Two simultaneous start requests | One authoritative room at most |
| Duplicate end/cancel request | Safe idempotent result |
| Database/auth lookup unavailable | Fail closed; no token |
| Applicant reads another user's application/internal notes | Denied |
| Client writes eligibility/admin/audit rows | Denied |
| Audit event update/delete from client | Denied |
| Country transfer with old approval | Old-scope grant cannot authorize new country |
| Replay/forged request correlation or actor ID | No authority escalation |

Test on deployed Edge Function and production-equivalent isolated test project before release. Include SQL/RLS tests, Edge Function integration tests, concurrency tests, LiveKit token/publish tests, and Android device tests.

## 8. Rollout and release gates

1. Product decision: approve country source, creator eligibility criteria, review process, appeal/rejection behavior, admin appointment process, and active-Live revocation policy.
2. Schema/RLS review: prepare migration and policies separately; inspect grants, indexes, constraints, audit immutability, and rollback plan.
3. Backend implementation: implement scoped admin decision endpoints and authoritative creator checks in existing livekit-control start/activate; preserve current LiveKit lifecycle.
4. Negative and positive tests: prove all matrix cases in isolated environment; verify deployed function version and source hash.
5. Operational controls: define who provisions initial India Main Admin out-of-band, emergency revocation, audit review, support escalation, and recovery if all admins are locked out.
6. Client adapter: only after backend passes, implement adapter against existing lifecycle; preflight is display-only and never the enforcement boundary.
7. UI route: only after authorization passes, wire both approved entry points to the same Studio module: main + → Go Live and Profile → Creator Studio. Keep Profile → Creator Center separate and unchanged. Preserve existing + actions Create Reel and Create Post.
8. Runtime verification: Expo export, Android build, physical-device camera/mic permission tests, LiveKit publish/viewer join, reconnect, heartbeat, end/cancel, revocation, and two-account tests.
9. Release decision: only then consider enabling production Go Live. TypeScript success alone is insufficient.

## 9. Explicitly out of scope / still unverified

- No production schema or policy exists by virtue of this document.
- No creator approval table/workflow has been confirmed in inspected production schemas.
- Existing global meei_role=admin remains insufficient to establish India Main Admin or Country Admin authority.
- This design does not establish eligibility rules (age, identity verification, content policy, monetization status, or minimum profile requirements); product owner must define them.
- Multi PK, public/private Audio Room, private invite codes, and Punishment PK need separate server-authoritative contracts and tests.
- No production code, database, Edge Function deployment, UI route, original STUDIO repo, Creator Center, APK, or PR merge is changed by this proposal.
