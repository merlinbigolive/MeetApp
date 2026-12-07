# MEEi Creator Center — Migration and Test Readiness

Status: review-only implementation gate  
Branch: `feature/meei-product-v6-profile-integration`  
Scope: Creator Center backend only; no production database changes

## Why this gate exists

A repository inspection of the feature branch found:

- `supabase/config.toml` exists and currently contains only Edge Function JWT settings.
- The `supabase/` directory contains `config.toml` and `functions/`; it does not currently contain a checked-in `migrations/` directory or `tests/` directory.
- Existing SQL setup and hardening scripts are stored at repository root (for example, `schema.sql` and multiple `supabase_*.sql` files), rather than in a tracked migration sequence.
- The existing `schema.sql` creates public application tables and policies. It is not a safe baseline to replay against an already-populated production project without a separately verified migration-history and drift assessment.

These repository observations do not establish the current remote project's migration-history state. No production SQL was executed to inspect or change it.

## Required implementation sequence

1. **Preserve the current production state.** Do not replay root-level bootstrap SQL and do not create a paid Supabase development branch as a prerequisite.
2. **Establish a reproducible local/test database path.** Use a disposable local Supabase stack or isolated test database. Never point automated migration tests at the production project.
3. **Use the installed Supabase CLI workflow to create migration files.** The Supabase project guidance requires creating a new migration with `supabase migration new <descriptive_name>`; do not hand-invent migration filenames.
4. **Keep the first Creator Center migration additive and isolated.** It must create only the approved private Creator Center schema and its required objects. It must not rewrite existing profile, subscription, live-session, post, media, or account data.
5. **Keep private accounting data out of client-facing schemas.** The proposed `creator_private` schema must not be exposed through the Data API. Apply least-privilege grants and defense-in-depth RLS. No client-side direct writes to authoritative ledgers or payout state.
6. **Add pgTAP tests before considering deployment.** Tests must cover schema shape, constraints, creator-to-creator isolation, anonymous denial, client write denial, append-only ledger behaviour, idempotency/replay protection, role-scoped admin access, and sensitive payout-field non-disclosure.
7. **Run the complete local verification sequence.** Apply migrations to a disposable local database, run `supabase test db`, run database lint/advisors where supported, inspect generated SQL, and record the exact results.
8. **Review deployment separately.** A successful local test does not authorize production deployment. Production application requires explicit founder approval after the migration and policy review.

## Required security assertions

- A creator can read only their own Creator Center read model and permitted history.
- A creator cannot create, edit, delete, or self-approve authoritative Beans, salary, entitlement, VIP/SVIP, verification, or withdrawal records.
- A creator cannot read another creator's private ledger, salary statement, withdrawal destination, or application review notes.
- Admin access is derived from trusted server-side authorization, never user-editable `user_metadata`.
- Country Admin scope is enforced server-side; Main Admin privileges are not inferred from a generic `admin` label.
- Any privileged database function is exceptional, narrowly granted, uses a fixed safe `search_path`, validates the authenticated actor and scope, and writes an audit event.
- Monetary values use integer paise; ledger amounts and salary calculations are not floating-point.
- Ledger and audit history are append-only; corrections use compensating entries or explicit revisions.
- Every settlement or state transition has a server-enforced idempotency key and transactional consistency.

## Business-policy blockers (must not be guessed)

The schema can be tested structurally before these policies are finalized, but production calculations and state transitions cannot be completed safely until the founder confirms:

- Complete Beans-to-INR conversion and monthly salary target chart.
- Which earning types qualify for salary and whether the discussed ₹0.50/Bean value remains valid.
- Live qualification thresholds, eligible room types, minimum days/hours, and anti-abuse rules.
- Salary cycle timezone, cut-off, rounding, statement revision and dispute rules.
- Withdrawal minimum/maximum, debit timing, fees, limits, and supported methods.
- Premium application categories, eligibility and review rules.
- VIP/SVIP benefits, entitlement validity and revocation rules.
- Country Admin versus India Main Admin authority matrix.
- Retention and deletion rules for financial, identity and audit records.

Existing salary examples in prior product notes are reference rows only; do not extrapolate missing tiers or derive new payment rules from them.

## UI and product preservation gate

- Do not redesign, recolour, relabel, rearrange, or remove any PRODUCT v6 or Creator Center UI element.
- Keep the original Creator Center screen files unchanged; make backend compatibility changes in separate adapters/services.
- Do not show fabricated balances, earnings, salary, eligibility, applications, or entitlements.
- Until a real authenticated backend is available, fail closed with the existing safe unavailable state.
- Keep PR #40 draft and unmerged until code review, isolated database tests, and the required product-policy decisions are complete.

## Current verification status

- Repository structure inspected on the feature branch.
- Supabase documentation consulted for local pgTAP testing and migration workflow.
- No migration file created: the Supabase CLI is not available through the GitHub repository connector, and migration filenames must be generated by the CLI.
- No production SQL, DDL, DML, grants, RLS policies, functions, triggers, or storage changes executed.
- No local database test or CI result is claimed by this document.


## Schema draft prepared (2026-12-06)

A separate design-only SQL draft has been added at `docs/proposals/MEEI_CREATOR_CENTER_SCHEMA_DRAFT.sql`.

- It proposes isolated `creator_private` tables for Beans ledger, qualified Live activity, versioned salary statements, withdrawal requests/events, Premium applications, creator entitlements, and admin audit events.
- It deliberately grants no schema/table access to `anon` or `authenticated`; no creator-facing RPCs or admin mutation functions are included yet.
- RLS is enabled as defense in depth. Append-only triggers protect ledger, qualification, salary revisions, withdrawal/application events, entitlements, and audit history; withdrawal request status snapshots remain controlled server-side state.
- Premium application review transitions are represented as separate immutable application events. A later implementation must add narrowly reviewed server-side access functions and role-scope checks before any UI can read these records.
- The SQL file is explicitly **not a migration** and must not be executed. It was committed as a review artifact only.
- No Supabase CLI migration was generated, no local database was available for pgTAP execution, and no remote/production database was contacted or changed.
- Next gate: review table contract and business rules, then use the Supabase CLI to generate a timestamped migration in an isolated local project and add pgTAP security tests.


## Schema-draft review findings — do not deploy yet (2026-12-06)

A source-only review of `docs/proposals/MEEI_CREATOR_CENTER_SCHEMA_DRAFT.sql` identified additional design items that must be resolved before generating a migration:

1. **Direct referral commission accounting is not represented yet.** Add a separate immutable referral commission ledger or settlement domain. It must reference the referred host, the original direct referrer, the eligible gift settlement/source event, the applicable policy version, commission base, rate, amount in paise, cycle, idempotency key, and reversal linkage. It must enforce one-level direct attribution and prevent referrer reassignment, self-referral, duplicate credits, and downline commission.
2. **Gift settlement source is not represented in this draft.** Beans ledger entries alone are not a complete gift settlement ledger. The authoritative gift event must prove sender debit, host credit/share, platform share, refunds/reversals, and unique settlement. Referral commission must be calculated only from eligible settled events and the approved platform-share base.
3. **Salary statement immutability needs an explicit transition contract.** The draft blocks UPDATE/DELETE on salary statements, while the product lifecycle includes pending review, approval/rejection, revisions, and paid settlement. Preserve append-only history by defining immutable statement revisions plus separate immutable review/settlement events; do not depend on in-place status mutation.
4. **Withdrawal state consistency needs transactional enforcement.** The request row has a mutable status snapshot and a separate immutable event table. A narrowly scoped server transaction must lock the request, validate allowed transitions, append exactly one event, update the snapshot, and require verified finance evidence before PAID.
5. **Entitlements and audit require actor/scope proof.** The schema shape alone does not authorize Country Admin/Main Admin. Role assignment, country scope, revocation freshness, trusted source references, and audit writes must be implemented and tested in server-side workflows before any entitlement or review action is enabled.
6. **Financial domains must remain separate.** Gift/Beans settlement, creator monthly Live salary, direct-host referral commission, creator-to-creator subscription revenue, and withdrawals are distinct ledgers. Sender Beans rewards remain deferred and must not be introduced as a liability or redemption flow in this phase.

These are design review findings only. No SQL in the draft was executed or edited, no migration was generated, and no production object was changed.


## Accounting contract v1 and current verification correction (2026-12-06)

A separate review-only accounting contract has been added at [MEEI_CREATOR_CENTER_ACCOUNTING_CONTRACT_V1.md](./MEEI_CREATOR_CENTER_ACCOUNTING_CONTRACT_V1.md). It defines the distinct gift/Beans, host share, MEEi platform share, direct referral commission, Live salary, creator subscription revenue and withdrawal domains; event lifecycles; immutability/idempotency rules; role/privacy boundaries; and a negative security/acceptance test matrix.

Important arithmetic issue surfaced while formalizing the examples: ₹8 lakh eligible gift target produces a ₹4 lakh MEEi platform share under the 50/50 split. A 20% commission on that platform share is ₹80,000, not ₹1.6 lakh. The earlier ₹1.6 lakh example mathematically equals 40% of the platform share. This discrepancy is explicitly marked as a founder policy confirmation blocker; neither example is an executable commission rule until the rate/base/tier calculation is approved. The ₹5 lakh example (15% of ₹2.5 lakh platform share = ₹37,500) is arithmetically consistent, but the tier policy remains unapproved.

### Current-commit CI clarification

The earlier note that no workflow run was returned is superseded for commit `36a4e64430574a7dd092caebb4763dbde20925ac`: GitHub Actions reported successful MEEi TypeScript Check (run 480) and MEEi Dependency Security Audit (run 25). These checks ran on that code commit. The subsequent documentation-only accounting-contract commit does not inherit a new CI result unless a workflow run is reported for its own SHA. No database test, local Supabase test, Expo export, or Android release build is claimed.

This addendum is documentation only. It does not approve or execute SQL, migrations, grants, RLS, functions, production writes, payment or payout operations, UI changes, or PR merge.
