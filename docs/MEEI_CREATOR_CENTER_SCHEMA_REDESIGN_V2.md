# MEEi Creator Center — Schema Redesign v2

**Status:** Architecture proposal only — not SQL and not approved for execution  
**Date:** 2026-12-06  
**Repository / branch:** `merlinbigolive/MeetApp` / `feature/meei-product-v6-profile-integration`  
**Related:** Accounting Contract v1; Isolated Backend Test Plan v1; existing schema draft (design-only)

## 1. Decision and safety boundary

This document replaces the earlier schema draft as the preferred design direction for review. It does **not** modify or delete that earlier draft and is not a migration.

No production or linked Supabase project may be changed under this document. No table, schema, function, trigger, policy, grant, role, storage object, data row, payment, withdrawal or payout is authorized. PR #40 must remain Draft/Open/Unmerged unless the founder separately authorizes a merge.

The original seven Creator Center screens, visual design, labels, navigation behavior and the original `merlinbigolive/CREATOR` repository remain frozen and untouched.

The first implementation target, if separately approved, must be a disposable local Supabase database with synthetic records only. Do not copy production financial or personal data into it.

## 2. Core architecture decisions

1. **Event-first accounting:** authoritative source events and immutable accounting entries are the evidence. Dashboard totals are derived read models, not editable wallet fields.
2. **Separate financial domains:** gift settlement, host share, MEEi platform share, Beans, direct referral commission, Live salary, creator subscription revenue and withdrawals must never be merged into one spendable balance.
3. **Minor units only:** INR is stored as integer paise; Beans are integer units. No floating-point financial arithmetic.
4. **Append-only history:** corrections, reversals, review decisions, payout evidence and entitlement changes are new linked events. No silent update/delete of financial history.
5. **Session-derived identity:** creator ownership always derives from verified server-side Supabase session identity. Caller-supplied creator IDs and public IDs are never authorization.
6. **Narrow server boundary:** clients receive only a typed, masked snapshot and their own paginated history. Privileged writes go through narrowly scoped server workflows.
7. **Policy versioning:** every calculation stores the immutable policy version and source evidence used. Missing or ambiguous policy means fail closed.
8. **No UI expansion now:** direct-referral commission is a separate backend domain. Do not add UI elements or change the frozen Creator Center screens in this phase.

## 3. Proposed private schema domains

All names below are logical proposals. Exact SQL types, FK targets, indexes, constraints and Supabase-specific security behavior must be reviewed against a disposable database before migration authoring.

### A. Policy and program configuration

**Logical record: `program_policy_versions`**

Purpose: immutable approved versions of gift allocation, Beans accounting, referral commission, Live qualification, salary, withdrawal, Premium eligibility and entitlement rules.

Minimum fields:
- policy ID, program key, version number;
- status: DRAFT, APPROVED, RETIRED;
- effective-from/effective-until timestamps;
- validated policy payload and payload schema version;
- author, approver, created-at and approved-at;
- optional superseded policy reference.

Invariants:
- unique program + version;
- approved policy payload cannot be edited;
- a new rule requires a new version;
- no overlapping effective policies unless the program explicitly supports scoped segments;
- the calculation records retain the exact policy version used.

Policy payload validation must be server-side. Never accept a client-supplied percentage, target, conversion rate, timezone or rounding rule as authoritative.

### B. Verified gift source and allocation

**Logical record: `gift_settlements`**

Purpose: prove that a gift transaction is valid and settled before any creator/platform earning is recorded.

Minimum fields:
- settlement ID;
- trusted source system and immutable source event/transaction ID;
- sender ID and recipient host ID;
- gift SKU/catalog version;
- gross amount in paise and ISO currency;
- settlement state and source verification reference;
- idempotency key;
- settlement timestamp;
- allocation policy version;
- correlation/reconciliation reference.

**Logical record: `gift_allocations`**

Purpose: preserve the allocation of one verified gift settlement.

Minimum fields:
- allocation ID and gift settlement ID;
- host share paise;
- MEEi platform share paise;
- explicitly modelled fee/tax/adjustment components only when an approved policy requires them;
- allocation policy version and calculation snapshot;
- created-at and reconciliation status.

Invariants:
- unique trusted source event identity;
- one finalized allocation per source settlement and allocation policy;
- sum of allocation components must reconcile to approved gross amount;
- no client-originated gift tap, animation or amount can create a settlement;
- pending, failed, cancelled, disputed, refunded or chargeback events cannot be presented as final earnings;
- refund/chargeback creates linked compensating records; original settlement/allocation is preserved;
- retries and concurrent webhook deliveries produce one result only.

Illustrative arithmetic under the discussed 50/50 rule: ₹12,000 gross = ₹6,000 host share + ₹6,000 MEEi platform share. This is not authorization to hard-code SKU prices or launch the split before the allocation policy is approved.

### C. Beans ledger — distinct from rupee allocation

**Logical record: `beans_ledger_entries`**

Purpose: immutable creator Beans movements, linked to an approved source event.

Minimum fields:
- entry ID and creator ID;
- entry kind and signed Beans delta;
- source domain, source record ID and source event ID;
- state: PENDING, SETTLED, REVERSED;
- idempotency key;
- reversal-of entry ID when applicable;
- policy version and any approved reference-rate snapshot;
- trusted actor/system identity and timestamps.

Invariants:
- available Beans are derived only from eligible settled ledger entries;
- no direct client balance write;
- each source event can create only the permitted number of entries;
- reversals are separate entries and cannot exceed the unreversed original amount;
- salary, referral commission, subscription revenue and sender rewards are not silently posted as gift Beans;
- the deferred sender Beans reward and Beans-to-currency conversion remain excluded.

A separate materialized balance, if ever introduced for performance, is only a cache/projection and must be reconcilable to the immutable ledger. It is not the source of truth.

### D. Direct referral attribution and commission

**Logical record: `direct_referral_attributions`**

Purpose: permanently record one qualifying direct referrer for one referred host.

Minimum fields:
- attribution ID;
- referred host ID;
- direct referrer ID;
- accepted-at and lock-at timestamps;
- attribution source/reference;
- status and approved attribution policy version;
- trusted acceptance actor/system;
- exception/correction reference where an authorized exception exists.

Invariants:
- one qualifying direct referrer per host;
- no self-referral, cycle, duplicate or second-/third-level relationship;
- lock after the policy-defined acceptance point;
- no silent reassignment;
- a correction is a separately authorized, reasoned and audited exception;
- commission recipient is the original direct referrer only.

**Logical record: `referral_commission_entries`**

Purpose: immutable commission calculation for an eligible referred-host settlement.

Minimum fields:
- commission entry ID;
- referred host ID and original direct referrer ID;
- locked attribution record ID;
- qualifying gift settlement/allocation source ID;
- eligible MEEi platform-share base in paise;
- applied rate and tier identifier;
- policy version and monthly cycle ID;
- commission amount in paise;
- state, idempotency key and calculation timestamp;
- reversal/adjustment linkage and audit correlation ID.

Invariants:
- commission base is the eligible MEEi platform share only, never gross gift value or host share;
- no commission without locked direct attribution and eligible settled source event;
- unique idempotency per eligible source, host, referrer, cycle and policy calculation;
- refund/chargeback creates linked commission reversal/adjustment;
- no downline commission;
- no extrapolation above ₹20 lakh while the rule is undefined.

**Policy remains unresolved:** proposed 10%, 12%, 15%, 20% bands are not executable until the founder approves the target measure, exact boundaries, whole-period versus marginal-tranche method, rate, cap, above-₹20L handling, qualifying gift types, cycle/timezone, hold, tax, rounding and reversal rules. Do not infer these from examples.

### E. Live qualification and salary

**Logical record: `live_qualification_revisions`**

Purpose: preserve each server-calculated qualification result for a creator/date/policy.

Minimum fields:
- creator ID, activity date and IANA timezone;
- policy version and calculation revision;
- qualified minutes and qualified-day outcome;
- source session evidence references;
- calculation status: PROVISIONAL, FINAL, EXCLUDED;
- exclusion reason and calculation timestamp.

Invariants:
- raw client session duration is not trusted as final qualified time;
- overlapping intervals, duplicate heartbeats, stale sessions, impossible duration and excluded room types are handled by server rules;
- final revisions are immutable;
- recalculation creates a new revision with a reason and evidence link;
- policy timezone and day-boundary are explicit.

**Logical record: `salary_statement_revisions`**

Purpose: immutable month-wise salary calculation snapshots.

Minimum fields:
- creator ID, cycle start/end and timezone;
- statement revision number;
- policy version;
- qualified days, minutes and any approved salary metric snapshots;
- salary amount in paise and currency;
- calculation evidence/source IDs;
- created-at and calculation correlation ID.

Do not put mutable approval/payment status on an immutable calculation row.

**Logical record: `salary_statement_events`**

Purpose: append-only lifecycle decisions.

Event kinds include SUBMITTED_FOR_REVIEW, APPROVED, REJECTED, CORRECTED, SUPERSEDED and DISPUTED, subject to final policy.

Minimum fields:
- statement revision ID;
- prior/new lifecycle state;
- actor identity and server-verified role/scope;
- reason code/note;
- timestamp, idempotency/correlation ID;
- related revision when superseded.

**Logical record: `salary_settlement_events`**

Purpose: separate finance evidence from salary calculation/review.

Minimum fields:
- statement revision ID;
- settlement attempt/reference;
- amount and currency;
- settlement result;
- verified finance source and timestamp;
- reversal/reference if settlement later fails or is reversed.

Invariants:
- salary is never inferred from current Beans balance;
- incomplete salary policy blocks calculation;
- statement revisions remain immutable;
- only authorized review events can approve/reject;
- PAID is a derived display state only after verified settlement evidence;
- no client can mark salary paid;
- salary batches around the 4th/5th are operational targets, not proof or authorization of payout.

### F. Withdrawal reservation and state events

**Logical record: `withdrawal_requests`**

Purpose: immutable creator request facts plus a minimal current-state projection if needed for efficient reads.

Minimum fields:
- request ID and creator ID;
- public reference;
- requested amount in paise and currency;
- approved payout method code;
- masked destination snapshot;
- request idempotency key;
- created-at;
- current-state projection only if maintained transactionally from events.

**Logical record: `withdrawal_events`**

Purpose: append-only state transitions.

Minimum fields:
- withdrawal ID;
- event sequence/version;
- from-state and to-state;
- actor identity and verified role/scope;
- reason code/note;
- finance evidence reference where relevant;
- idempotency key and correlation ID;
- timestamp.

**Logical record: `withdrawal_balance_reservations`** (only if an approved payable-balance model requires it)

Purpose: prevent concurrent requests from spending the same payable amount.

Minimum fields:
- creator ID and withdrawal ID;
- reserved amount and currency;
- reservation/release/consume event reference;
- state and timestamps;
- idempotency key.

Invariants:
- reserve/debit timing must be explicitly approved before implementation;
- reservation and request creation are atomic;
- insufficient balance rejects without partial mutation;
- all state transitions follow an explicit allow-list;
- concurrent transitions lock/compare version and only one valid transition commits;
- PAID requires verified finance settlement evidence;
- full bank/UPI details and secrets never appear in Creator Center read models, logs or audit snapshots;
- no real payout provider is activated in this phase.

### G. Premium applications and entitlements

**Logical record: `premium_application_submissions`**

Purpose: immutable application submission facts.

Minimum fields:
- application ID and creator ID derived from verified session;
- category key and sanitized length-limited note;
- policy version used for eligibility;
- submission idempotency key;
- public reference and timestamp.

**Logical record: `premium_application_review_events`**

Purpose: append-only review history.

Minimum fields:
- application ID;
- from/to status;
- reviewer ID and verified role/country scope;
- reason code/note;
- timestamp and correlation ID.

Invariants:
- one active pending application under the approved uniqueness rule;
- eligibility and duplicate checks happen transactionally;
- application ticket is returned only after submission and audit event commit;
- application approval alone does not grant VIP/SVIP or verification.

**Logical record: `creator_entitlement_events`**

Purpose: immutable grant, suspend, resume, expire and revoke events.

Minimum fields:
- creator ID and entitlement key;
- source type/reference and policy version;
- event type and validity interval;
- actor/system and verified role/scope;
- reason and timestamp.

The current entitlement shown in the app is a server-derived projection from events, not a client-editable row. Payment-derived entitlements remain inactive until a separately approved payment integration exists.

### H. Protected admin authorization and audit

**Logical record: `admin_role_assignments`**

Purpose: protected role assignment distinct from user-editable metadata.

Minimum fields:
- user ID;
- role key (e.g. COUNTRY_ADMIN, INDIA_MAIN_ADMIN, FINANCE_REVIEWER);
- country scope where applicable;
- effective-from/until;
- assignment/revocation actor and reason;
- status and timestamps.

Invariants:
- generic legacy `admin` claim is not India Main Admin;
- role cannot be self-assigned through user-editable metadata;
- Country Admin scope is checked against trusted target-country data on every privileged operation;
- Main Admin is a separate protected authority;
- revocation behavior and token freshness are explicitly tested;
- sensitive actions use fresh server-side authorization, not stale client role labels.

**Logical record: `creator_admin_audit_events`**

Purpose: append-only evidence for every privileged decision and financial correction.

Minimum fields:
- actor, verified role and scope snapshot;
- target creator and entity;
- action key and reason;
- redacted before/after snapshot;
- correlation ID and timestamp.

Application roles cannot update/delete audit events. Audit snapshots must exclude tokens, secrets, full payout destinations and unnecessary personal data.

## 4. Read model and adapter boundary

The authenticated Creator Center read endpoint should:
- accept no creator ID as an authorization parameter;
- derive creator identity from the verified session;
- return the existing seven-screen contract's required values only;
- compute balances and statuses from authoritative event/ledger sources;
- return canonical numeric values and ISO timestamps, with pagination for long ledgers;
- mask payout destinations and omit reviewer-only notes;
- never return demo values as production data;
- fail closed when data sources or policy versions are unavailable.

The existing `ICreatorCenterService` interface can be adapted outside the frozen screen files. The current module-global Premium service proxy must be tested for simultaneous route instances and account switching before production injection; if unsafe, use route-scoped dependency injection without editing the supplied UI screens.

Direct referral commission has no current field in the existing Creator Center snapshot type. Keep it backend-only until the founder separately approves any UI placement or contract extension.

## 5. Security model — design requirements, not grants

- Keep the private accounting schema outside exposed Data API schemas.
- Do not grant broad client table DML.
- Do not treat service-role possession as a substitute for business authorization.
- Prefer narrowly scoped server workflows that validate every transition and derive the actor from verified session.
- Any SECURITY DEFINER function requires a separate security review: fixed safe search_path, minimal EXECUTE grants, explicit auth and role/scope checks, safe ownership/RLS assumptions and atomic audit writes.
- No service-role secret in Android, Expo public variables, client bundle or logs.
- All creator-facing reads must enforce ownership; admin reads/actions must enforce target country and role scope.
- Append-only evidence should be protected against mutation by application roles and tested using the actual function/table owner context.
- Do not rely on RLS alone to protect against broad table privileges such as TRUNCATE; grants must be reviewed independently.

## 6. Required transaction boundaries

Each operation is one atomic transaction with idempotency:
1. Gift settlement: verify trusted source → insert unique settlement → create allocation → create related ledger entries → reconciliation → commit.
2. Refund/chargeback: verify source reversal → append compensating allocation/ledger entries → adjust eligible referral commission → audit → commit.
3. Referral commission: verify locked attribution → derive eligible platform-share base → load approved policy → insert idempotent commission entry → audit/reconciliation → commit.
4. Salary calculation: load final qualification evidence and approved policy → write immutable statement revision → commit.
5. Salary review/settlement: verify actor and scope → validate state transition → append review/finance event → audit → commit.
6. Withdrawal request: derive creator → lock payable projection → validate funds and idempotency → reserve according to approved policy → create request/event → commit.
7. Withdrawal transition: verify actor/scope → lock/version-check request → validate transition and finance evidence → append event and update projection atomically → audit → commit.
8. Premium application: derive creator → validate eligibility and pending uniqueness → create immutable submission and event → commit before returning ticket.
9. Entitlement: verify trusted source or scoped admin → append event → update/read projection → audit → commit.

No partial success response is allowed if any required accounting or audit write fails.

## 7. Migration design checklist

Before a separate migration candidate is authored:
- inspect live schema, FK targets, existing gift/payment event source and current migration history;
- confirm the real upstream gift settlement system and stable source-event identity;
- decide whether Beans are units, accounting credits or a display-only metric for each event type;
- approve all policy versions and lifecycle state machines;
- resolve financial record retention and account deletion/legal retention treatment;
- define ownership and country source as trusted server data;
- review private schema grants, default privileges, function ownership and search_path;
- define idempotency scopes and concurrent transaction locks;
- specify indexes and query plans for creator/cycle/event lookups;
- specify migration rollback/forward-fix strategy;
- generate migration only through the reviewed Supabase CLI workflow in a disposable local database;
- run pgTAP, integration, concurrency, replay, reversal, IDOR and admin-scope tests;
- preserve hashes of the seven frozen UI screens and original kit repo;
- request separate approval before any staging/production deployment.

## 8. Decisions still blocked on founder approval

No implementation should guess:
- complete gift SKU pricing and source settlement evidence;
- whether the 50/50 split applies to every gift and how fees/taxes/refunds are treated;
- referral target measure, exact tier boundaries, whole-period vs marginal tranche, above-₹20L behavior, caps, tax, holds, rounding and monthly timezone;
- attribution acceptance/lock moment and exception process;
- complete Beans/salary schedule, eligible Live room types, daily thresholds, timezone and anti-abuse rules;
- salary cutoff, review/dispute and correction process;
- withdrawal limits, fees, destination verification and reservation/debit timing;
- Premium criteria, review authority and entitlement durations;
- Country Admin / India Main Admin / Finance Reviewer authority matrix;
- financial/audit retention and deletion treatment.

Sender Beans rewards and Beans-to-currency conversion remain deferred. Creator paid-subscription revenue remains a separate accounting domain. Payment collection and payout execution remain disabled.

## 9. Verification record

This is a documentation-only schema architecture proposal based on source review of the active feature branch and the checked-in design-only SQL draft. It has not been parsed as SQL, migrated, run through pgTAP, or tested against a database.

No SQL was executed. No production Supabase object, policy, grant, data or setting was changed. No UI file was edited. No payment or payout was activated. No merge or deployment was performed.
