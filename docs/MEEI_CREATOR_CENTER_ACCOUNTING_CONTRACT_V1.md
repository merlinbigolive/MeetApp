# MEEi Creator Center — Accounting Contract v1 (Review Only)

**Status:** Design contract only — not implementation authorization  
**Date:** 2026-12-06  
**Repository / branch:** `merlinbigolive/MeetApp` / `feature/meei-product-v6-profile-integration`  
**Related:** `MEEI_CREATOR_CENTER_BACKEND_CONTRACT_PROPOSAL.md`, `MEEI_CREATOR_CENTER_SCHEMA_DESIGN.md`, `MEEI_CREATOR_CENTER_MIGRATION_READINESS.md`

## 1. Scope and hard boundaries

This contract defines the proposed server-side accounting boundaries and verification cases for Creator Center. It is not SQL, a migration, an RPC specification ready to deploy, a payment instruction, or permission to change production.

- Preserve the original seven Creator Center screens and all visible UI exactly. Backend work must use adapters/services outside those screen files.
- Keep the original `merlinbigolive/CREATOR` repository untouched.
- The authenticated Creator Center route remains fail-closed until a real authenticated service and tests exist. No demo fallback or fabricated balances.
- Do not change production Supabase schema, data, grants, RLS, functions, storage, or settings without separate explicit approval.
- Do not activate Razorpay, payment collection, withdrawals, or payout execution in this phase.
- Sender Beans rewards and Beans-to-currency conversion remain deferred and are excluded.
- The caller-supplied creator ID is navigation context only. Every backend operation derives the actor from the verified Supabase session and enforces ownership on the server.

## 2. Separate financial domains — never merge balances

The following are independent ledgers and read models. A dashboard may summarize them separately, but must not combine them into one spendable balance or infer one from another.

| Domain | Authoritative source event | Proposed ledger/read model | Explicit exclusion |
|---|---|---|---|
| Gifts / Beans | Validated, settled gift transaction | Gift settlement record plus immutable Beans entries | Not monthly salary, subscription revenue, or referral commission |
| Host gift share | Settled gift allocation | Host share entry tied to the gift settlement | Not gross gift value |
| MEEi platform share | Same settled gift allocation | Platform share entry tied to the gift settlement | Not creator income |
| Direct-host referral commission | Eligible host gift settlement and locked direct attribution | Separate immutable referral commission ledger | No downline, no commission on gross gift value |
| Monthly Live salary | Approved Live qualification + versioned salary policy | Immutable salary statement revisions and review/settlement events | Not gift Beans or referral commission |
| Creator-to-creator paid subscription | Verified subscription payment/renewal/refund | Separate subscription revenue/entitlement domain | Not gift earnings or Live salary |
| Withdrawals | Approved payable balance and verified finance settlement | Withdrawal request plus immutable state/finance events | Not a new earning or commission |

A gift settlement must reconcile to its allocation components. The agreed illustrative split is **50% creator host share / 50% MEEi platform share**. Example: a ₹12,000 Dragon gift yields ₹6,000 host share and ₹6,000 MEEi share before any separately approved costs, taxes, refunds or adjustments. This is a product rule to be encoded only after its currency basis, gift pricing and reversal handling are formally versioned.

## 3. Gift settlement — authoritative event flow

1. A trusted gift settlement processor receives a verified payment/gift event. Client UI events, animation playback, a gift tap, or a client-supplied amount are never proof of settlement.
2. The processor validates payer, recipient host, gift SKU/value, currency, transaction state, source event identity, and anti-replay/idempotency key.
3. In one database transaction it records the unique settled gift event and its allocation: gross gift value, host share, MEEi platform share, currency/minor units, allocation-policy version, timestamps and source references.
4. The transaction creates corresponding immutable accounting entries. For INR, monetary values use integer paise; never floating-point arithmetic.
5. A pending, failed, cancelled, disputed, reversed or refunded event is not treated as a final settled earning. If a later refund or chargeback occurs, append linked compensating/reversal entries; never edit or delete the original settlement.
6. A repeated webhook/event with the same source identity is idempotently ignored or returns the original result. It must not create a second host credit or platform credit.
7. Reconciliation checks that host share + platform share + any explicitly modelled fee/tax components equal the approved gross allocation. Any unexplained difference blocks settlement finalization and is audited.

**Gift ledger minimum fields (logical contract):** immutable entry ID; source gift event ID; sender and host IDs; gift SKU; gross amount and currency; host share; platform share; entry type; signed amount in minor units; allocation policy version; settlement status; idempotency key; original/reversal linkage; recorded/settled timestamps; trusted processor identity and audit correlation ID.

## 4. Direct referral commission — one level only

### Attribution

- A host may have at most one qualifying direct referrer, captured by a trusted onboarding/referral-acceptance workflow.
- Attribution becomes immutable once the host's qualifying account relationship is established under the approved policy. Corrections require a separately authorized, audited exception; never silently reassign.
- Reject self-referral, cycles, duplicate attribution, referrer account farming, and any second-/third-level/downline commission.
- The commission recipient is the original direct referrer only. The referred host's own creator earnings remain independent.

### Commission base and current proposal

The agreed model is **a percentage of MEEi's platform share**, not a percentage of total gift value and not a deduction from the host's 50% share.

Current proposed monthly target bands (not yet an executable policy):

| Referred host monthly target | Proposed rate applied to MEEi platform share |
|---:|---:|
| Up to ₹1 lakh | 10% |
| Above ₹1 lakh to ₹3 lakh | 12% |
| Above ₹3 lakh to ₹7 lakh | 15% |
| Above ₹7 lakh to ₹20 lakh | 20% |
| Above ₹20 lakh | Not defined — do not extrapolate |

Examples for arithmetic review only:
- ₹5 lakh eligible gift target: host share ₹2.5 lakh; MEEi share ₹2.5 lakh; at the proposed 15% rate, direct referrer commission is ₹37,500; MEEi retains ₹2,12,500 before costs/taxes.
- ₹8 lakh eligible gift target: host share ₹4 lakh; MEEi share ₹4 lakh; at the proposed 20% rate, commission is ₹80,000? **Correction required before policy approval:** the earlier discussed example of ₹1.6 lakh corresponds to 40% of the platform share, not 20%. Therefore this example must not be used as a rate confirmation. Reconfirm the intended rate and example with the founder before implementation.

**Unresolved policy decisions:** whether tier is determined by total eligible host gift target, platform share, or another approved measure; exact inclusive/exclusive boundary behavior at ₹1L/₹3L/₹7L/₹20L; whether the tier rate applies to the entire month's eligible platform share or marginal tranches only; treatment above ₹20L; qualifying gift types; refunds/chargebacks; caps; tax/withholding; rounding; monthly cycle/timezone; hold/dispute window; and payout eligibility. Do not calculate or pay commission until a versioned policy is approved.

### Referral commission ledger minimum fields

Immutable commission ID; referred host ID; original direct referrer ID; locked attribution record/version; qualifying gift settlement source ID; eligible platform-share base in paise; applied rate; tier/policy version; commission amount in paise; cycle ID; idempotency key; status; reversal link; calculation timestamp; and audit correlation ID.

A unique constraint/idempotency rule must prevent more than one commission credit for the same eligible source event, host, referrer and policy calculation. Reversal of an eligible gift must create a linked commission reversal or adjustment. No commission can be generated from unsettled gifts, host share, unrelated subscription revenue, or salary.

## 5. Monthly Live salary — independent calculation and immutable history

- The salary engine consumes only server-validated Live qualification records and a founder-approved, versioned salary policy.
- Presence/discovery rows, client-reported durations, gift totals, and referral commission are not substitutes for qualified Live minutes/days.
- The known salary chart reference rows (5,000 Beans = ₹2,500; 10,000 = ₹5,000; 15,000 = ₹7,500; each currently noted as 40 hours / 15 days) are incomplete reference rows. Do not extrapolate missing tiers or assume a full tariff.
- Each monthly statement records source qualification IDs, cycle, policy version, calculation breakdown, amount in paise, currency, revision number, and creation time.
- Preserve history through immutable statement revisions and separate immutable review/settlement events. Do not mutate a previously approved statement in place to hide changes.
- Recalculation creates a new revision with a reason and linkage to the superseded revision.
- Approval/rejection requires an authorized reviewer and audit event. A PAID event requires verified finance evidence and a unique settlement reference; a UI status or client claim is insufficient.
- The operational target previously discussed is salary batch processing around the 4th/5th of the month. Exact cycle close, timezone, processing date, exceptions and dispute window remain policy decisions; no automatic payout is authorized.

## 6. Withdrawal lifecycle — design only, no payment execution

Proposed state transitions must be explicitly allow-listed, for example:

`REQUESTED → UNDER_REVIEW → APPROVED → PROCESSING → PAID`

and controlled rejection/cancellation paths. The final state graph and who may trigger each edge require approval.

For each transition, a single trusted transaction must:
1. lock the withdrawal request;
2. verify the current state and permitted next state;
3. recheck available payable balance and applicable limits;
4. verify actor role and country scope where relevant;
5. append one immutable transition event with actor, timestamp and reason;
6. update only the server-controlled current-state snapshot;
7. require verified finance evidence before PAID; and
8. use an idempotency key to prevent duplicate processing or duplicate payment.

Creators may read only their own masked withdrawal history. They cannot edit status, destination, payable amount, finance reference, or review decision. Payment-provider and payout execution remain off.

## 7. Premium application, entitlements and subscriptions

- Premium application submission is not an entitlement. It cannot itself grant VIP/SVIP, verification, a profile badge, or paid benefits.
- Submission identity comes from the verified session, not payload creator IDs or public IDs. Eligibility and duplicate-pending checks occur server-side in one transaction.
- A successful response/reference is returned only after a real database commit. Preview adapters always return a failure and must never look like a real ticket.
- Review/approval is a separate authorized, audited event.
- VIP/SVIP and verification are separate server-issued entitlement domains with explicit validity, source, policy version, issuer, revocation and expiry events.
- Creator-to-creator paid subscriptions have their own verified payment, renewal, grace-period, refund and expiry lifecycle. They must not be merged with gift/Beans, Live salary or referral commission.

## 8. Roles, privacy and server authority

- Creator reads are scoped to the authenticated actor's own records. Changing IDs, filters, path parameters or public IDs must not expose another creator's data.
- No direct creator INSERT/UPDATE/DELETE access to financial ledgers, qualification, salary decisions, referral commissions, entitlements, withdrawal state, or audit events.
- Country Admin can act only within an explicitly assigned, trusted country scope. India Main Admin authority requires a distinct protected role; a generic `admin` claim is not sufficient.
- Every privileged operation checks current role, scope, actor status and target country on the server and writes an immutable audit event.
- Never trust user-editable metadata, app state, navigation IDs, local storage, or client calculations as authority.
- Service-role credentials remain server-only. Creator-facing responses mask payout destinations and exclude reviewer-only notes and other creators' records.
- Sensitive identity and finance data require a separate retention/deletion policy before implementation.

## 9. Minimum acceptance and negative test matrix

| Area | Required test | Expected result |
|---|---|---|
| Authentication | Anonymous snapshot or mutation request | Denied |
| Ownership / IDOR | Creator A requests Creator B data by swapping IDs, filters or references | No data disclosed |
| Client writes | Creator attempts to insert/update/delete ledger, salary, commission, entitlement or withdrawal state | Denied |
| Attribution | Self-referral, duplicate referrer, changed referrer, circular/downline chain | Rejected; no commission |
| Gift idempotency | Same settled gift webhook delivered repeatedly | One settlement and one host/platform allocation |
| Gift validation | Client fabricates gift success or amount | Ignored/rejected |
| Gift reversal | Refund/chargeback after settlement | Original preserved; linked compensating entries created |
| Allocation | Host + platform allocation does not reconcile to approved gross amount | Settlement blocked and audited |
| Commission base | Commission request uses gross gift value or host share | Rejected; platform-share base only |
| Commission idempotency | Same source event recalculated/replayed | No duplicate commission |
| Commission reversal | Source gift reversed/refunded | Linked commission reversal/adjustment |
| Commission tiers | Boundary, above-₹20L, and marginal-vs-whole-base cases | No calculation until approved policy fixture exists |
| Live qualification | Overlap, impossible duration, stale heartbeat, replay, client duration tampering | Excluded or safely deduplicated |
| Salary reproducibility | Same source events + same policy version recalculated | Same result and traceable revision |
| Salary policy gap | Missing tier or unapproved rate | Calculation blocked; no extrapolation |
| Salary immutability | Attempt to edit/delete prior statement/review event | Denied; correction requires revision/event |
| Salary paid state | PAID without verified finance reference | Rejected |
| Withdrawal concurrency | Two simultaneous transitions or duplicate payment callback | One valid transition; no duplicate payment |
| Withdrawal transition | Invalid status jump or unauthorized actor | Rejected and audited |
| Premium application | Forged creator ID, duplicate pending submission, ineligible creator | Session identity used; duplicate/ineligible submission rejected |
| Entitlement separation | Premium application approved without entitlement workflow | No VIP/SVIP/verification grant |
| Admin scope | Country Admin acts on another country; generic admin claims Main Admin | Denied |
| Audit | Privileged adjustment/review/state change | Immutable actor/target/reason/time/source event recorded |
| Privacy | Creator requests payout destination or reviewer notes | Masked destination only; private notes withheld |
| UI fail-closed | Backend unavailable or demo snapshot returned | Safe unavailable state; no demo data or fake success |

## 10. Approval blockers before implementation

The founder must approve a versioned policy for: complete salary/Beans chart; Live eligibility thresholds and room types; gift SKU valuation and allocation/reversal policy; referral tier boundaries and rate basis (including the arithmetic inconsistency noted above); monthly cycle/timezone; rounding; commission caps/holds/tax; withdrawal limits/fees/methods; Premium eligibility; entitlement benefits/durations; admin role/scope matrix; retention; and finance evidence requirements.

After policy approval, the safe sequence is: create migration through Supabase CLI in a disposable local/test project; implement minimal server-only functions; add pgTAP and integration tests; review grants/RLS/function search paths; verify two-account IDOR and role-scope cases; implement the typed authenticated read adapter; run TypeScript, tests, Expo export and Android release CI; then request separate explicit production deployment approval.

## 11. Current verification and non-actions

- Source-reviewed the existing typed service contract and Navigator. The service remains `UnavailableCreatorCenterService` by default; the Navigator rejects demo snapshots and configures the stable Premium service proxy to the injected service.
- The `authenticatedCreatorId` argument and optional `creatorId` in the Premium payload are not authorization. A future backend must ignore them for actor identity and derive the actor from the verified session.
- The live project catalog previously showed no Creator Center-specific Beans, salary, withdrawal, entitlement or referral commission ledger. Existing `profiles`, `subscriptions` and `live_sessions` are not substitutes.
- This document is design-only. No code, SQL, migration, schema, policy, production data, grant, RLS, function, payment, payout or UI change is included.
- Current PR #40 remains Draft/Open/Unmerged. No merge is authorized.
- At commit `36a4e64430574a7dd092caebb4763dbde20925ac`, GitHub Actions reported successful MEEi TypeScript Check (run 480) and MEEi Dependency Security Audit (run 25). This does not establish database tests, runtime security tests, Expo export or Android release build success.
