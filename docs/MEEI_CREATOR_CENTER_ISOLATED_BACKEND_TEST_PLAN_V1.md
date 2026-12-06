# MEEi Creator Center — Isolated Backend Test Plan v1

**Status:** Design and test specification only — no migration or test has been executed  
**Date:** 2026-12-06  
**Repository / branch:** `merlinbigolive/MeetApp` / `feature/meei-product-v6-profile-integration`  
**Related:** `MEEI_CREATOR_CENTER_ACCOUNTING_CONTRACT_V1.md`, `MEEI_CREATOR_CENTER_MIGRATION_READINESS.md`, `MEEI_CREATOR_CENTER_SCHEMA_DRAFT.sql`

## 1. Authorization and safety boundary

This plan is a review artifact. It is not permission to:
- execute the schema draft against production or any linked Supabase project;
- create or apply a production migration, RPC, Edge Function, role, grant, policy, trigger or table;
- change the existing Creator Center UI, its seven original screens, theme, copy or navigation design;
- activate payments, Razorpay, withdrawals or payouts;
- change the original `merlinbigolive/CREATOR` backup repository;
- merge PR #40.

The only acceptable first execution target, after separate approval, is a disposable local Supabase database or explicitly isolated test project with synthetic users and synthetic financial events. Production data must not be copied into that environment.

## 2. Source contract findings

The active branch currently exposes:
- `ICreatorCenterService.fetchCreatorCenterSnapshot(authenticatedCreatorId)`;
- `ICreatorCenterService.submitPremiumCreatorApplication(payload)`;
- a fail-closed `UnavailableCreatorCenterService`;
- an explicit demo adapter;
- a Navigator that defaults to the unavailable adapter, requires an authenticated navigation identity, rejects `isDemoPreview`, and clears its stable Premium-screen service proxy on cleanup.

Important interface caveats:
1. `authenticatedCreatorId` is navigation context, not authorization. The eventual backend endpoint should take no creator ID for ownership scope and derive `auth.uid()` from the verified session. If a compatibility layer still sends the ID, the server must ignore it for authorization and optionally reject a mismatch.
2. `PremiumApplicationPayload.creatorId` and `publicUserId` are client-controlled values. The backend must derive the creator from the session; public IDs are display/input context only and must never select the target account.
3. `acceptedForReview: true` and a non-empty ticket reference may be returned only after the application row and its audit event commit atomically.
4. The snapshot type currently has no direct-referral commission view. Do not add a UI field or alter the frozen screens in this phase. Referral ledger design and future read-model mapping remain separate.
5. The stable Premium service proxy is module-global mutable state. Before any production adapter is injected, test route mount/unmount, rapid account switch, failed load, overlapping navigator instances, and stale async responses so one creator's injected service cannot leak into another route.

These are source-level observations, not executed runtime test results.

## 3. Current SQL draft gap assessment

The checked-in `docs/proposals/MEEI_CREATOR_CENTER_SCHEMA_DRAFT.sql` is explicitly marked DESIGN ONLY. It is not ready to be migrated. The following gaps must be resolved in a new reviewed draft before isolated execution:

| Domain | Current draft gap | Required design before migration |
|---|---|---|
| Gift settlement | No authoritative gift settlement/allocation event table | Record verified source gift event, gross value, currency, host share, MEEi share, policy version, settlement status, idempotency and reversals |
| Beans ledger | Current draft uses `source_ref` and entry types but does not prove upstream gift settlement or fully model pending/settled/reversed state | Link immutable Beans movements to a unique authoritative settlement; define which gift/Beans conversion rules are approved |
| Referral commission | No referral attribution or commission ledger | Add locked direct attribution and immutable commission entries based only on eligible MEEi platform share; one level only |
| Salary history | Salary row has mutable status/reviewer/settlement columns and immutable trigger | Separate immutable statement revisions from append-only review and finance settlement events; avoid a contradictory mutable-row/immutable-trigger design |
| Withdrawal | Request table lacks idempotency, payable-balance reservation/debit model, and a fully specified transition graph; events lack uniqueness/correlation guarantees | Define transactional reservation/debit timing, idempotency, allowed transitions, actor scope, finance evidence and immutable transition events |
| Premium application | Application row has mutable status while also being protected as immutable; review event exists but lifecycle is not fully specified | Separate immutable submission facts from append-only review events or define a tightly controlled state snapshot with immutable event history |
| Entitlements | Current table is an immutable snapshot but does not explicitly model revocation/expiry events | Define entitlement event history and server-derived current entitlement projection |
| Audit and admin scope | Draft audit fields do not by themselves prove trusted role/country scope | Resolve protected role assignment, target-country derivation, revocation and per-action authorization |
| Service authority | SQL draft grants broad table DML to service_role | Prefer narrowly scoped server functions and least-privilege service access; review function owner, search_path, EXECUTE grants and RLS bypass explicitly |

Do not patch the existing SQL draft piecemeal or execute it. Reconcile the design first, then create a separately versioned migration candidate.

## 4. Test environment and synthetic fixtures

After separate approval, create only a disposable local/test database. Seed synthetic records:
- Creator A and Creator B in different country scopes;
- Direct referrer R and referred host H;
- an unrelated creator U and a second-level/downline candidate D;
- Country Admin CA assigned to one synthetic country;
- India Main Admin MA as a distinct protected role;
- a generic legacy `admin` claim user G who is not Main Admin;
- synthetic settled, pending, failed, refunded and chargeback gift events;
- synthetic Live sessions with normal, overlapping, stale-heartbeat, replayed and impossible-duration patterns;
- synthetic policy versions with intentionally incomplete salary and referral schedules.

Use integer paise for INR amounts and integer Beans. Keep fixtures deterministic, timezone explicit and all event IDs stable so idempotency and replay tests can be repeated.

## 5. Required test suites and acceptance criteria

### A. Authentication, ownership and IDOR
- Anonymous snapshot read and every mutation: deny.
- Creator A requests Creator B's records by swapping UUID, public ID, query filter, pagination cursor or payload creator ID: no disclosure and no mutation.
- Authenticated session A sends navigation ID B: server still scopes to A or rejects the mismatch.
- Expired, revoked or invalid session: deny.
- Client cannot write ledger, qualification, salary, commission, entitlement, withdrawal state or audit records directly.
- No service-role secret appears in app bundle, Expo public config, network response or client logs.

**Pass condition:** every request is authorized from verified server-side session and role/scope, never from client-supplied identity.

### B. Gift settlement and allocation
- Replayed identical source event/webhook 2, 10 and concurrent 100 times: one settlement only.
- Client-only gift success animation or fabricated amount: creates no settlement.
- Pending/failed/cancelled/disputed gift: no final earning.
- Valid settled ₹12,000 gift under the approved 50/50 policy: ₹6,000 host share and ₹6,000 platform share, represented as 600000 paise each.
- Allocation components do not reconcile to gross: transaction fails closed and emits an auditable reconciliation exception.
- Refund/chargeback after settlement: original remains immutable; linked compensating entries reverse the correct components exactly once.
- Duplicate reversal event: no second reversal.
- Wrong currency, unknown SKU, wrong recipient or mismatched payer: reject.

**Pass condition:** one verified settlement produces one balanced allocation; retries and reversals cannot duplicate or silently rewrite money.

### C. Direct referral attribution and commission
- H can have only one accepted direct referrer R; attribution cannot be silently changed after lock.
- Self-referral, duplicate attribution, circular referral, R referring R, second-level D and downline chain: reject/no commission.
- No eligible settled gift: no commission.
- Commission base supplied as gross gift or host share: reject.
- Commission base is only eligible MEEi platform share under the approved policy version.
- Same source settlement and policy recalculated/replayed: one commission credit.
- Source gift refunded/charged back: one linked commission reversal/adjustment.
- Boundary tests at exactly ₹1L, ₹3L, ₹7L, ₹20L and one paise either side; above ₹20L must remain blocked until an explicit rule exists.
- Whole-month tier versus marginal tranche must be a policy fixture selected by approval; tests must fail closed if policy version is missing.
- Rates, rounding, caps, cycle timezone, eligible gift categories, hold period and tax handling must come from an immutable approved policy version, never client input.

**Pass condition:** one-level direct commission is deterministic, policy-versioned, idempotent and based only on the eligible platform share. No rate is enabled by this test plan itself.

### D. Live qualification and salary
- Duplicate heartbeat/session events do not inflate minutes.
- Overlapping sessions are not double-counted.
- Stale heartbeat, impossible duration, client-clock tampering, replayed session end and excluded room type do not qualify.
- Timezone/day-boundary and month-boundary sessions use the approved IANA timezone and cycle policy.
- Missing salary tier or incomplete chart blocks calculation; never extrapolate.
- Same evidence plus same salary policy version yields reproducible output.
- Recalculation creates a new revision with reason and source linkage; prior revisions remain unchanged.
- Review/rejection/approval requires a separately authorized actor and immutable event.
- PAID requires verified finance settlement evidence and unique settlement reference; no UI/client status can mark it paid.
- Salary batch schedule around the 4th/5th is not a payout authorization; calendar, cutoff and exception policy must be approved.

**Pass condition:** salary is derived only from validated qualification evidence and approved policy; all historical decisions remain auditable.

### E. Withdrawal state machine
- Test every allowed transition and every disallowed edge in the approved graph.
- Concurrent approve/reject or process/cancel requests: only one valid transition commits.
- Duplicate provider callback or repeated request idempotency key: no duplicate debit or payout.
- Insufficient available payable balance: reject without partial mutation.
- Reserve/debit timing is tested against the approved policy; no negative payable balance.
- PAID without verified finance evidence: reject.
- Creator can read only own masked history and cannot change amount, method, destination, status or reviewer fields.
- Every successful transition and every privileged denial is traceable to actor, role, scope, reason, time and correlation ID.

**Pass condition:** transitions are atomic, allow-listed, idempotent and supported by finance evidence. No payment provider or real payout is used in this phase.

### F. Premium application and entitlement
- Payload creator ID/public ID spoofing: server derives the creator from session.
- Duplicate pending submission and concurrent double-submit: one active application only.
- Ineligible creator: no application accepted.
- Application row and submission audit event commit together; failure returns no ticket.
- Approval/rejection requires correct scoped reviewer and append-only review event.
- Application approval alone does not grant VIP, SVIP or verification.
- Entitlement grant/revoke/expiry is independently authorized, versioned and auditable.
- Preview adapter and unavailable adapter never return success-shaped ticket references.

**Pass condition:** application status and entitlement are separate domains; no client-controlled benefit grant.

### G. Admin scope, audit and privacy
- Country Admin can act only on target creators in assigned country.
- Generic `admin` claim cannot be treated as India Main Admin.
- India Main Admin is a distinct protected role and cannot be self-assigned through user metadata.
- Role revocation takes effect within an approved short authorization window.
- Audit rows cannot be updated/deleted by application roles.
- Audit snapshots exclude secrets, full bank/UPI details, tokens and unnecessary personal data.
- Creator A cannot read reviewer-only notes or another creator's financial details.
- Payout destination is masked in all creator-facing responses and logs.

**Pass condition:** role, country scope and target identity are resolved on the server for every privileged operation, with immutable audit evidence.

### H. Adapter and frozen UI integration
- Unavailable adapter continues to fail closed and never fabricates zeros or demo balances.
- Authenticated route rejects `isDemoPreview=true`.
- Premium submission cannot show success until server commit is confirmed.
- Rapid account switch while a snapshot is in flight cannot render the previous account's data.
- Unmount during fetch cannot set state or leak service binding.
- Two simultaneous Navigator instances cannot cross-wire the module-global Premium service proxy; if they can, replace that global proxy with a route-scoped safe injection mechanism without editing original screen UI.
- All seven original Creator Center screen files and the original backup repository retain identical hashes.
- Snapshot response fields map to existing types without UI layout, styling, copy, icon or behavior changes.

**Pass condition:** no cross-account data, no demo fallback, no visual regression and no fake success.

## 6. Test execution order after approval

1. Review and replace the current incomplete schema draft with a new versioned design; do not execute the existing draft.
2. Confirm policy decisions and event ownership with the founder.
3. Create a disposable local Supabase database and synthetic fixture set.
4. Write migration candidate and pgTAP schema/invariant tests.
5. Add server-only RPC/Edge Function tests and two-account integration tests.
6. Run concurrency, replay, reversal, role-scope and IDOR suites.
7. Run query-plan/index checks and migration rollback/restore drills.
8. Wire only a typed authenticated read adapter after all security tests pass.
9. Run TypeScript, unit/integration tests, Expo export, Android release CI and device verification.
10. Present results and exact migration diff for separate approval before any production action.

## 7. Explicit unresolved policy approvals

No calculation or payout can be enabled until these are decided and versioned:
- complete gift SKU valuation, settlement source, currency and 50/50 allocation details;
- referral tier boundaries, whether rate applies to whole eligible monthly platform share or marginal bands, above-₹20L handling, cap, tax, hold and reversal policy;
- direct referral attribution acceptance and lock moment;
- full Beans/salary chart, Live eligibility, eligible room types, daily threshold and timezone;
- monthly cycle close, salary batch processing and dispute window;
- withdrawal minimum/maximum, fee, destination verification and when payable balance is reserved/debited;
- Premium criteria, reviewer scope, entitlement durations and revocation;
- Country Admin / India Main Admin role and country-scope matrix;
- financial/audit retention and account-deletion handling.

Sender Beans rewards and Beans-to-currency conversion remain excluded. Creator subscription revenue remains a separate domain. Payment collection and payout execution remain disabled.

## 8. Verification record

At authoring time, the source files were inspected on the feature branch. The latest observed PR #40 head was `cd4d1c454ba3155e0402ae4d0357d673abe5d53f`, Draft/Open/Unmerged. TypeScript Check and Dependency Security Audit both reported success for that head. These CI checks do not mean any database migration, pgTAP, runtime security test, Expo export or Android build was executed.

No SQL was executed, no production Supabase object or data was changed, no UI file was edited, and no merge or deployment was performed.
