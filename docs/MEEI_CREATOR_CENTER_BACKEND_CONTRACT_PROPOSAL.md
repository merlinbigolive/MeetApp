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

Important source-level finding: the current copied `PremiumEligibilityScreen.tsx` imports `defaultCreatorCenterService` directly instead of receiving the Navigator's injected `service`. Therefore a future production adapter cannot safely be considered fully wired until this service-injection path is resolved. Preserve the supplied screen's visual output; do not silently route Premium submissions to the demo adapter.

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
