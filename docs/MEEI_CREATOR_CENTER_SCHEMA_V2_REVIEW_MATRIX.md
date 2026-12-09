# MEEi Creator Center — Schema v2 Review Matrix

**Status:** Design review only; no SQL, migration, pgTAP or database execution  
**Date:** 2026-12-06  
**Branch:** feature/meei-product-v6-profile-integration  
**Parent:** MEEI_CREATOR_CENTER_SCHEMA_REDESIGN_V2.md

## 1. Review outcome

Schema Redesign v2 is a logical architecture, not a migration-ready schema. This matrix defines relational constraints and security tests that a future SQL candidate must satisfy. All names below are proposals. No database object is created by this document.

## 2. Cross-cutting requirements

| Area | Required design | Acceptance test |
|---|---|---|
| Identity | Creator owner derived from verified server session; FK to canonical user identity | Creator A cannot read/write Creator B data by changing IDs or cursors |
| Keys | Stable primary key on every table; FK on every trusted relationship | Duplicate and orphan references rejected |
| Money | Integer paise + ISO currency; Beans as separate integer units | No float arithmetic; boundary and overflow tests |
| Idempotency | Unique scope tied to upstream event/operation | Concurrent retries produce one result |
| Immutable history | Append-only events; protect UPDATE, DELETE, TRUNCATE and owner paths | Mutation denied for application roles |
| Audit | Same transaction as privileged mutation | Audit insert failure rolls back mutation |
| Policy | FK to immutable policy version; effective date resolved server-side | Missing/overlapping policy fails closed |
| Privacy | Mask payout destinations; exclude secrets and unnecessary PII | Snapshot and log redaction tests |
| Retention | Explicit financial/legal retention and deletion policy | Account deletion does not silently erase required evidence |
| Concurrency | Row locks or compare-and-swap state version | Concurrent requests cannot overspend or double-transition |

## 3. Table-by-table review

| Logical table | PK / FK requirements | Unique and check requirements | Index and test requirements |
|---|---|---|---|
| program_policy_versions | PK policy_id; self-FK for superseded version | UNIQUE(program_key, version); valid effective interval; approved payload immutable | Prevent overlapping approved effective intervals; test overlap race and policy tampering |
| gift_settlements | PK settlement_id; FKs sender, host, policy | UNIQUE(source_system, source_event_id); positive gross; valid currency/state | Unique source lookup; host + settled_at; test forged source and duplicate webhook |
| gift_allocations | PK allocation_id; FK settlement and policy | UNIQUE(settlement_id, allocation_policy); components reconcile to gross | settlement_id lookup; test mismatch and duplicate finalization |
| beans_ledger_entries | PK entry_id; FK creator, source, policy; self-FK reversal | UNIQUE(creator_id, idempotency_key); nonzero delta; reversal <= unreversed original | creator + created_at + id; test replay, cross-owner source and over-reversal |
| direct_referral_attributions | PK attribution_id; FKs host, referrer, policy | One locked referrer per host; host <> referrer; valid lock state | referrer + accepted_at; test duplicate, self-referral, cycle and reassignment |
| referral_commission_entries | PK commission_id; FKs attribution, host, referrer, allocation, policy, cycle | Unique source/referrer/policy/cycle/calculation; base and amount >= 0; host/referrer match attribution | referrer + cycle and host + cycle; test spoofed base, tier edges, replay, reversal |
| live_qualification_revisions | PK revision_id; FKs creator, session, policy; self-FK supersedes | Unique creator/date/policy/revision; minutes 0–1440; revision > 0 | creator + activity_date; test overlapping sessions, replay and timezone boundary |
| salary_statement_revisions | PK revision_id; FKs creator, policy, cycle; self-FK supersedes | UNIQUE(creator, cycle, revision); salary >= 0 | creator + cycle + revision desc; test deterministic recalculation and immutable prior revision |
| salary_statement_events | PK event_id; FKs statement, actor, related revision | Unique statement + idempotency; valid event/state transition | statement + sequence/time; test unauthorized and illegal transitions |
| salary_settlement_events | PK settlement_event_id; FK statement and reversal | Unique finance source/event; valid amount/currency/result | statement + created_at; test forged callback and duplicate settlement |
| withdrawal_requests | PK withdrawal_id; FK creator and optional tokenized payout destination | UNIQUE(creator_id, idempotency_key); amount > 0; approved method/currency | creator + created_at; test owner isolation and duplicate request |
| withdrawal_events | PK event_id; FK withdrawal and actor | Unique withdrawal + event sequence/idempotency; valid transition | withdrawal + sequence; test concurrent transitions and audit rollback |
| withdrawal_balance_reservations | PK reservation_id; FKs creator, withdrawal, payable source | UNIQUE(withdrawal_id); nonnegative amount; one active reservation | creator + state; test simultaneous requests cannot overspend |
| premium_application_submissions | PK application_id; FKs creator, policy | UNIQUE(creator, idempotency); one active pending per approved rule | partial unique pending index; creator + submitted_at; test double submit |
| premium_application_review_events | PK event_id; FKs application, reviewer, role assignment | Unique application + idempotency; valid transition and required reason | application + time; reviewer + time; test wrong-country reviewer |
| creator_entitlement_events | PK event_id; FKs creator, source, policy, actor | Unique source + entitlement + event kind; valid event/interval | creator + entitlement + time; test approval does not grant entitlement |
| admin_role_assignments | PK assignment_id; FKs user, assigning/revoking actor | Valid role/scope pair; effective interval; no conflicting active assignments | user + interval; country + role; test self-assignment and revocation |
| creator_admin_audit_events | PK audit_event_id; FKs actor and optional target | Required reason/action/correlation; immutable and redacted | target + time, actor + time, correlation; test TRUNCATE and rollback |

## 4. Relational invariants that need explicit database enforcement

### Policy registry
- Every calculation references one exact immutable program policy version.
- Approved policy payload cannot be edited; changes require a new version.
- Overlapping approved effective intervals for the same program/scope must be blocked at database level, including concurrent inserts.
- Historical calculations are never silently recomputed under a newer policy.

### Gift settlement and allocation
- The canonical trusted gift event source and stable event ID must be confirmed before defining foreign keys.
- Unique source event identity is enforced in the database, not only webhook code.
- One finalized allocation per source settlement and approved allocation policy.
- Allocation components must reconcile to gross within the same transaction.
- Refund/chargeback creates linked compensating events; original settled evidence remains immutable.
- Client gift tap, preview animation or client-reported amount can never create settlement evidence.

### Beans and money
- Beans and INR ledgers are separate units and never one spendable wallet.
- Polymorphic source references require server validation because ordinary FKs cannot validate arbitrary source tables.
- Reversal must reference the same creator and same unit domain.
- Cumulative reversals cannot exceed the original settled entry.

### Direct referral
- Exactly one locked direct referrer per host; no self-referral, cycles or downline.
- Commission host/referrer must match the locked attribution.
- Commission base is derived server-side from eligible MEEi platform-share allocation; never trusted from a client.
- Rate bands, monthly cycle, whole-period vs marginal tranche, cap, tax, hold, rounding and above-₹20L behavior remain blocked pending founder approval.

### Salary and withdrawal
- Salary calculation rows are immutable; review and settlement are separate event streams.
- PAID is derived only from verified finance settlement evidence.
- Withdrawal request, payable balance reservation and initial event must commit atomically.
- Concurrency control prevents two requests reserving the same payable balance.
- PAID withdrawal requires independently verified settlement evidence and a unique source event.

### Premium, entitlements and admin
- Application approval is not entitlement grant.
- Entitlement is granted/revoked through separate authorized events.
- Country scope derives from trusted target-country data.
- Generic legacy admin claim is not India Main Admin.
- Every privileged operation checks role, scope, target, action and current assignment validity.
- Audit insertion is atomic with privileged action.
- Row triggers alone do not protect against TRUNCATE, owner or DDL paths; grants and ownership require separate review.

## 5. Indexing strategy

Candidate query patterns to validate with EXPLAIN on synthetic data:
- Creator dashboard: creator + cycle/date + stable descending cursor.
- Histories: creator + created_at DESC + ID DESC.
- Webhook idempotency: unique source system + source event ID.
- Commission: host/referrer + cycle + policy + source.
- Salary: creator + cycle + revision DESC.
- Withdrawal: creator + created_at; request + event sequence.
- Audit: target + created_at; actor + created_at; correlation ID.
- Entitlements: creator + entitlement + validity/status.

Avoid speculative indexes on every field. Validate selectivity, FK lookup indexes, write amplification and realistic-scale query plans.

## 6. Proposed authorization matrix

| Operation | Creator | Country Admin | India Main Admin | Finance Reviewer |
|---|---|---|---|---|
| Read own snapshot/history | Own only | No by default | No by default | No by default |
| Read another creator's finance data | Deny | Assigned country only if explicitly granted | Only if explicitly approved | Minimum finance scope |
| Submit own Premium application | Own only | No | No | No |
| Review Premium application | No | Assigned country if granted | Global only if granted | No |
| Calculate gift/commission/salary | No | No | No manual mutation | No manual mutation |
| Review salary | No | Assigned scope if approved | Global if approved | Finance evidence only |
| Approve/process withdrawal | No | No by default | Only if specifically granted | Approved finance actions only |
| Grant/revoke entitlement | No | Explicit scoped authority only | Explicit global authority | No |
| Assign/revoke admin roles | No | Deny | Dedicated protected workflow only | Deny |
| Alter audit events | Deny | Deny | Deny | Deny |

This is a proposal, not a current role/grant configuration. Every privileged permission requires separate approval.

## 7. Disposable-database test matrix

| ID | Scenario | Expected result |
|---|---|---|
| REL-001 | Duplicate source gift event | Unique violation; one settlement |
| REL-002 | Two finalized allocations for one source | Second rejected |
| REL-003 | Allocation does not reconcile to gross | Transaction rollback |
| REL-004 | Beans reversal references another creator | Rejected |
| REL-005 | Reversals exceed original entry | Rejected atomically |
| REL-006 | Duplicate locked referrer for host | Rejected |
| REL-007 | Commission host/referrer mismatch | Rejected |
| REL-008 | Commission base uses gross instead of platform share | Server rejects/recomputes |
| REL-009 | Overlapping approved policy intervals | Rejected |
| REL-010 | Mutate approved policy or immutable event | Rejected |
| REL-011 | Concurrent withdrawals spend same payable funds | At most one succeeds |
| REL-012 | PAID without finance evidence | Rejected |
| REL-013 | Salary PAID without settlement evidence | Rejected |
| REL-014 | Premium approved without entitlement grant | No entitlement created |
| REL-015 | Country Admin targets another country | Denied and audited |
| REL-016 | Generic admin attempts Main Admin action | Denied |
| REL-017 | Revoke role while session active | Sensitive action denied within approved freshness window |
| REL-018 | Audit insert fails during privileged mutation | Entire mutation rolls back |
| REL-019 | TRUNCATE attempted by application roles | Denied |
| REL-020 | Creator A requests Creator B row by ID/cursor | No disclosure |
| REL-021 | Same idempotency key submitted concurrently | One result |
| REL-022 | Refund/chargeback replayed | One compensating adjustment |
| REL-023 | Expired entitlement remains in client cache | Server denies privilege |
| REL-024 | Rapid account switch during snapshot load | No prior creator data leaks |
| REL-025 | Two routes inject separate service instances | No module-global service cross-wire |

## 8. Existing SQL draft blockers confirmed

The current design-only SQL draft is not ready to execute:
1. No authoritative gift settlement/allocation source.
2. No direct referral attribution or commission ledger.
3. Salary rows combine immutable trigger behavior with mutable status/reviewer/settlement fields.
4. Withdrawal has mutable status but no complete state machine, idempotency, reservation or verified finance-event contract.
5. Premium application status is mutable while application row is protected as immutable.
6. Entitlement rows combine current status and immutable trigger semantics without event lifecycle.
7. Admin actor_role is caller-provided text in the draft shape; trusted role assignment and target-country checks are absent.
8. Broad service_role table DML plus row triggers do not protect against TRUNCATE or owner/DDL mutation.
9. Beans source_ref is plain text and does not prove trusted source event or source ownership.
10. Live qualification uniqueness per session/policy does not prevent overlapping sessions or duplicate time aggregation.
11. Policy version is text without FK to an immutable policy registry.
12. Event records lack consistent idempotency and correlation guarantees.

Do not patch or execute the existing draft in place. Create a new versioned SQL candidate only after policy decisions and review.

## 9. Exit criteria before migration candidate

- Founder-approved policy specifications recorded with exact version and effective dates.
- Canonical gift settlement source and event identity confirmed.
- Every table has exact PK/FK/UNIQUE/CHECK constraints and retention behavior.
- Every privileged operation has role/scope definition and server authorization.
- Event transition graphs and idempotency scopes are complete.
- Financial invariants have a database-enforceable transaction design.
- Service-role and owner privileges, including TRUNCATE/DDL paths, reviewed.
- Synthetic fixtures and concurrency tests reproducible.
- Seven frozen Creator Center screen hashes recorded before/after integration.
- Disposable local migration, pgTAP, integration, concurrency, rollback and restore tests pass.
- Separate explicit approval received before staging or production deployment.

## 10. Verification record

Documentation-only review based on the active feature-branch schema redesign and existing design-only SQL draft. No SQL was executed or generated. No pgTAP test ran. No Supabase object, production data, grant, policy or setting changed. No UI was edited, no payment/payout activated, and no PR merge or deployment occurred.
