# MEEi Creator Center — Backend Contract Proposal

Status: design-only proposal; not deployed  
Date: 2026-12-06  
Repository: `merlinbigolive/MeetApp`  
Branch: `feature/meei-product-v6-profile-integration`

## 1. Purpose and non-negotiable constraints

Connect the preserved seven-screen Creator Center UI to authenticated, server-authoritative creator records without changing its visible design, labels, layout, colours, typography, spacing, icons, animations, or existing features.

This document is a contract proposal only. It does not authorize SQL, migrations, RPC deployment, Edge Function deployment, production writes, payout activation, payment activation, or changes to existing user data.

- A creator may read only their own Creator Center records.
- The client must never set or edit Beans balances, salary amounts, live qualification, withdrawal status, VIP/SVIP entitlement, verification, or Premium approval.
- Admin actions must be protected by server-verified roles and append-only audit history.
- Beans/gift earnings, monthly Live salary, and creator subscription revenue are separate accounting streams.
- No fabricated values, fallback demo values, or success-shaped placeholder tickets may be returned as production data.

## 2. Existing verified sources and limitations

The inspected Supabase project currently exposes profile, profile-media, follows, posts, subscriptions, and live-session data. The existing `live_sessions` fields include start time, heartbeat, end time, and status; heartbeat recency is useful for presence but does not by itself prove qualified salary hours or a finalized monthly salary.

The schema inspection did not establish authoritative Creator Center sources for:
- Beans wallet balance and immutable gift Beans ledger.
- Qualified daily live minutes / eligible live days.
- Monthly Live salary statements and admin settlement decisions.
- Withdrawal history.
- Creator-specific VIP/SVIP entitlements and Premium approval records.
- Creator benefit configuration.

Existing `subscriptions` rows must not be assumed to represent Creator Center VIP/SVIP until product types, ownership, payment verification, expiry, refunds, and entitlement rules are explicitly mapped.

## 3. Proposed read contract

### Authenticated snapshot

Proposed RPC/Edge Function: `creator_center_get_snapshot()`

Input: no creator/user ID supplied by the client.

Authorization:
- Derive creator identity exclusively from the verified Supabase session (`auth.uid()`).
- Reject unauthenticated calls.
- Never accept a caller-provided creator ID as the authority for row scope.
- Return only the caller's own creator records.

Response groups:
- `account`: profile display name, public ID only if an authoritative public-ID source is approved, country, verification state and account status.
- `subscription`: server-derived tier, validity, and entitlement status.
- `beans`: available, pending settlement, lifetime totals, approved reference rate and paginated immutable ledger entries.
- `liveTargets`: cycle label, valid live days, eligible hours, gift Beans milestone, daily qualification rule and recent qualified sessions.
- `premium`: server-calculated eligibility, criteria, status, and whether submission is currently allowed.
- `salaryReports`: month-wise approved salary statements, qualified days/hours, qualified Beans, rate, net salary, review status and settlement date.
- `withdrawals`: read-only withdrawal records with masked destination and server-controlled status.
- `subscriptionBenefits`: server-configured benefits and current entitlement state.
- `meta`: schema version, generated-at timestamp, and whether the result is demo data. Production route must reject or visibly fail closed if demo data is returned.

All monetary and Beans values must be numeric, typed, and server-authoritative. Dates should be ISO-8601 timestamps; display labels should be formatted by the client from canonical values where possible.

## 4. Proposed authoritative data domains

These are logical domains, not approved table names or migrations.

### A. Gift Beans ledger

Required record fields:
- Immutable ledger ID and creator ID.
- Source type and source reference (for example, validated LIVE gift settlement).
- Signed Beans delta and currency/reference-rate snapshot where applicable.
- Settlement state, recorded timestamp, and idempotency key.
- Server/service actor and audit metadata for adjustments.

Rules:
- Balance is derived from ledger entries or a server-maintained balance reconciled against the ledger.
- A unique idempotency key prevents duplicate gift settlement.
- Authenticated creators receive SELECT-only access to their own rows.
- No direct client INSERT/UPDATE/DELETE.
- Corrections use compensating ledger entries, never silent row edits.
- Subscription revenue and Live salary are excluded from gift Beans.

### B. Qualified Live activity

Required server-calculated records:
- Creator ID, session ID, activity date and cycle.
- Validated start/end intervals and heartbeat evidence.
- Qualified minutes after anti-abuse rules.
- Daily threshold result and reason for exclusion.
- Calculation version and audit timestamp.

Rules:
- Do not count an open session merely because a client reports it as active.
- Reject overlapping, impossible, replayed, or stale intervals.
- Calculate daily qualified minutes and cycle live days server-side.
- Presence/discovery `live_sessions` alone is not the salary ledger.

### C. Monthly Live salary

Required records:
- Creator ID, month/cycle, qualified days/hours, salary target tier, approved rate and calculated amount.
- Separate gift Beans qualification, if applicable to the approved salary rules.
- Status: pending calculation, pending admin review, approved, rejected, or paid.
- Admin reviewer, review timestamp, adjustment reason, payout batch reference and immutable audit trail.

Rules:
- The salary engine uses only approved, versioned policy configuration.
- Client cannot submit or edit salary figures or change a salary status.
- A paid status requires a verified finance settlement reference.
- Salary is not inferred from current Beans balance.

Known approved reference rows from the project handover (not a complete tariff table):
| Beans target | Salary reference | Hours/month | Days/month |
|---:|---:|---:|---:|
| 5,000 | ₹2,500 | 40 | 15 |
| 10,000 | ₹5,000 | 40 | 15 |
| 15,000 | ₹7,500 | 40 | 15 |

Do not extrapolate or invent missing target rows. Confirm the complete approved policy before implementing calculations.

### D. Withdrawal history

Required records:
- Creator ID, withdrawal reference, requested amount/Beans, masked destination, method, requested timestamp.
- Server-controlled status, finance reference, reviewer, settlement timestamp and rejection reason.
- Immutable audit events for every state transition.

For the current scope, Creator Center is read-only. Payout initiation and payment-provider integration remain deferred.

### E. Premium applications and creator benefits

Premium eligibility is computed server-side from approved account-age, age-verification, activity, policy and other program rules.

Proposed creator submission action: `creator_center_submit_premium_application(category, note)`
- Creator identity is derived from `auth.uid()`; no creator ID is accepted from the client.
- Server rechecks eligibility and existing pending applications at submission time.
- Use an idempotency key to prevent duplicate submissions.
- Return a real application reference only after a database transaction succeeds.
- Admin approval/rejection is a separate protected action, with role scope and audit history.

VIP/SVIP and verification are independent server-issued entitlements. A Premium application or local client state must never grant a badge or paid tier.

## 5. Security model

- RLS enabled on every creator-owned data table.
- Creator SELECT policies bind row ownership to `auth.uid()`.
- No creator write policy for financial, qualification, entitlement, verification, or approval records.
- Mutations occur only through trusted server code with explicit authorization and validation.
- Admin roles are resolved from protected server-side role records/claims; legacy or user-editable metadata is not sufficient.
- Country Admin scope is enforced server-side against the target creator's country.
- Main Admin actions require the protected Main Admin role; no automatic elevation from a generic `admin` claim.
- Every privileged change records actor, target, action, before/after values, reason, timestamp and request correlation ID.
- Service-role credentials never enter the Android bundle or client environment.
- Mask bank/UPI destinations; never return full payout credentials to the app.
- Rate-limit application submissions and other mutation endpoints.
- Test unauthenticated access, cross-user IDOR attempts, forged role claims, duplicate settlement, replayed live sessions, and unauthorized admin scope.

## 6. Client integration contract

The React Native client should receive one typed snapshot through an injected service interface. The same authenticated service instance must be used by every Creator Center screen, including Premium application submission.

Service-injection status: the original copied `PremiumEligibilityScreen.tsx` still imports the stable `defaultCreatorCenterService` proxy, preserving its source and visual output. The hardened Navigator configures that proxy to delegate to the same injected service used for snapshot reads. This resolves the earlier bypass risk at the integration layer. The injected service is currently fail-closed/unavailable by default; a production authenticated Supabase adapter still needs to be implemented and tested before Premium submission can be enabled.

Production route behavior:
- Never default an authenticated user to a hard-coded demo creator ID.
- Never show Maya/demo fixture values as the signed-in creator's records.
- If the authoritative service is unavailable, show a safe error/empty state using the approved UI treatment; do not silently fall back to demo data.
- Do not display a fake success toast or preview ticket as a real admin submission.
- Keep loading, retry and error behavior bounded and safe.

## 7. Delivery gates

Before production connection:
1. Founder reviews and approves the logical schema and business rules.
2. Confirm complete Beans, live qualification, salary and withdrawal policy with authoritative records.
3. Approve any new tables/RPCs/Edge Functions and their migration plan.
4. Implement isolated disposable-database tests first.
5. Add positive and negative RLS/authorization tests, including cross-user IDOR and role-scope cases.
6. Inject one authenticated service through the entire Navigator and every screen action.
7. Verify no demo fallback can be reached from a production authenticated route.
8. Run TypeScript, unit/integration, security, Expo export and Android release build checks.
9. Only after explicit approval, schedule production deployment and migration.

Until these gates pass, Creator Center remains a connected navigation/preview integration, not a production earnings dashboard.

## 8. Pre-live build blueprint (design only; not deployed)

This section translates the logical domains above into an implementation sequence. Names below are proposed names, not existing production tables. They must be reviewed before any migration is created or applied.

### Proposed data objects

| Proposed object | Purpose | Write authority | Creator access |
|---|---|---|---|
| `creator_beans_ledger` | Immutable gift/Beans credits, debits and compensating corrections | Trusted gift-settlement service only | SELECT own rows |
| `creator_live_qualification` | Server-calculated qualified minutes/days by creator, date and policy version | Trusted live-session processor only | SELECT own rows |
| `creator_salary_statements` | One versioned monthly salary calculation and review/settlement lifecycle | Salary engine + authorized finance/admin service | SELECT own rows |
| `creator_withdrawals` | Withdrawal requests and payout lifecycle history | Trusted withdrawal/admin/finance service | SELECT own rows |
| `creator_premium_applications` | Application, review decision and timestamps | Creator submission endpoint + authorized reviewer | SELECT own rows; submit through endpoint |
| `creator_entitlements` | Server-issued VIP/SVIP/benefit entitlements with validity | Trusted entitlement/payment/admin service | SELECT own rows |
| `creator_program_policy_versions` | Versioned live qualification, salary and Premium criteria | Main Admin policy workflow only | No direct creator access |
| `creator_admin_audit_events` | Append-only record of privileged actions and state transitions | Trusted server/admin service only | No direct creator access |

The final physical schema may use a different naming/layout if review finds a safer fit with existing conventions. Do not create duplicate sources of truth if an existing authoritative subsystem is later identified.

### Event-to-record lifecycle

1. **Gift settlement:** A validated, settled gift event is consumed once using a unique source-event/idempotency key. The settlement service writes the corresponding Beans ledger entry. Failed, pending, reversed or refunded gifts must not be counted as settled earnings. Corrections are new compensating entries linked to the original entry.
2. **Live qualification:** The server validates session ownership, start/end/heartbeat evidence, overlap, replay and anti-abuse rules. It writes qualified minutes and daily qualification under a specific policy version. Client-reported duration is never authoritative.
3. **Monthly salary:** At the close of a configured cycle, the salary engine snapshots qualified activity and the applicable approved policy version. It creates a statement with a calculation breakdown and status. Admin review may approve/reject with a reason; settlement changes to PAID only after a verified finance reference is recorded. Recalculation creates a new version/revision and preserves the prior audit trail.
4. **Withdrawal:** A withdrawal request is accepted only after server-side balance/eligibility checks. Each status transition is recorded with actor, timestamp and reason. A request is not considered paid merely because a client says it succeeded; a verified settlement reference is required. Payment-provider activation remains deferred.
5. **Premium application:** The authenticated endpoint derives creator identity from the session, checks eligibility and duplicate pending applications inside one transaction, and stores the application. It returns a reference only after commit. Reviewer decisions are separately authorized and audited. Application approval does not itself grant VIP/SVIP or a verification badge.
6. **Entitlements:** A separate trusted workflow grants, renews, suspends or expires entitlements. Profile badges and Creator Center benefit labels read this authoritative entitlement state; they never infer it from an application or client preference.

### Cross-domain invariants

- Beans gifts, Live salary, creator subscription revenue and withdrawals are distinct accounting domains. Never add them together as if they were one balance.
- Every financial/event write has a unique idempotency key and a source reference.
- Financial entries and audit events are append-only. Corrections use compensating events or explicit versioned revisions; no silent overwrites.
- All amounts store integer minor units (for INR, paise) where currency is involved; display formatting happens in the app. Beans remain integer units.
- Every calculated record stores the policy/version used, calculation timestamp and source references needed for reconciliation.
- All timestamps are UTC in storage; the app formats them in the creator's selected locale/time zone.
- Payout destinations are masked in creator-facing responses. Full bank/UPI details are never returned in the dashboard snapshot.
- Creator identity is derived from the authenticated session on every endpoint. A client-supplied creator ID is never an authorization input.
- Admin scope is checked on the server for every operation, including country scope. A generic or user-editable metadata claim is not sufficient authority.
- No public client receives a service-role key or direct write grants to these objects.

### RLS and API access matrix

| Actor | Read creator's own records | Read another creator | Create/update financial or entitlement records | Review/approve |
|---|---|---|---|---|
| Unauthenticated visitor | No | No | No | No |
| Authenticated creator | Own rows only | No | No direct writes | No |
| Country Admin | Only within approved country scope through protected admin workflow | No outside scope | Through audited server workflow only | Within approved country scope |
| Main Admin | Through protected admin workflow | As permitted by explicit global role | Through audited server workflow only | Global scope |
| Trusted backend service | Only the records required for its narrowly scoped task | Only as required by that task | Only its assigned domain | Only if explicitly assigned |

For exposed tables, enable RLS and grant only the minimum required privileges. Creator-facing views, if any, must not bypass RLS; prefer a carefully scoped authenticated RPC/service contract. Any privileged database function requires a separate security review of its schema, execution grants, search_path, auth checks and audit behavior before deployment.

### Minimum automated test matrix

- Creator A cannot read Creator B's Beans, Live qualification, salary, withdrawal, application or entitlement records by changing IDs or query filters.
- Unauthenticated requests are denied.
- A creator cannot INSERT/UPDATE/DELETE ledger, salary, qualification, withdrawal status, entitlement or review records through the Data API.
- Forged user metadata and stale/untrusted role claims do not grant admin access.
- Country Admin cannot act outside their assigned country; a generic `admin` claim does not grant Main Admin scope.
- Duplicate gift settlement, repeated Premium submission and replayed webhook/session events are idempotently rejected or safely deduplicated.
- Reversed/refunded gifts do not remain counted as settled earnings.
- Overlapping, impossible, stale-heartbeat and replayed Live intervals do not inflate qualified time.
- Salary calculation is reproducible from stored source events and the exact policy version; unknown policy rows are not extrapolated.
- A salary statement cannot become PAID without a verified finance settlement reference.
- A Premium application cannot grant an entitlement or verification badge by itself.
- Every privileged review, adjustment and state transition has an immutable audit event.
- Creator-facing responses mask payout destinations and contain no other creator's private data.
- Production Navigator rejects demo snapshots and uses the same authenticated service for snapshot reads and Premium submission.

### Policy decisions intentionally left configurable

Do not invent these values in code or SQL: complete Beans-to-salary target chart; minimum daily Live minutes; what counts as a qualified Live day/hour; eligible room types; gift reversal/refund treatment windows; monthly cycle timezone and close time; salary rounding; review deadlines; withdrawal minimum/fees/limits; Premium eligibility thresholds and application categories; VIP/SVIP benefit definitions and entitlement durations. The founder-approved policy must be versioned before the salary or eligibility engine is enabled.

### Delivery sequence

A. Finish this design review and resolve policy decisions.  
B. Implement schema and server logic in a disposable/local test environment only.  
C. Add deterministic unit tests plus RLS/IDOR/admin-scope integration tests.  
D. Review advisors, grants, function privileges, audit completeness and migration diff.  
E. Connect the typed authenticated adapter while preserving the original UI files byte-for-byte.  
F. Run TypeScript, app tests, Expo export and Android release CI.  
G. Obtain explicit founder approval for production migration/deployment.  
H. Enable live recording only when the corresponding gift, Live, salary, withdrawal or Premium workflow is itself enabled and monitored.

No schema, SQL, policy, production data, payout or payment changes were made by adding this design section.


## Schema draft artifact (2026-12-06)

The logical domains are now represented in a separate design-only SQL artifact: `docs/proposals/MEEI_CREATOR_CENTER_SCHEMA_DRAFT.sql`. It includes private tables for immutable Beans entries, calculated Live qualification, versioned monthly salary statements, withdrawal state events, Premium applications, entitlements, and admin audit history. The artifact intentionally provides no client grants, RLS policies for client reads, RPCs, payout execution, or business-rule calculations. It is not a migration and has not been executed. Production access remains blocked pending a reviewed service/RPC contract, policy decisions, local database tests, and separate explicit deployment approval.
