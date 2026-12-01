# MEEi Wallet Posting RPC and Read Model — Design Only

## Status and non-goals

Review-only backend design. This is not an implemented Edge Function/RPC, migration, financial policy, or permission to activate gifts, Diamond purchases, Beans earnings, creator commissions, withdrawal or payout. Do not deploy the accompanying SQL draft. No prices, exchange rates, gift split, creator share, fee, hold duration, payout eligibility or KYC rule is invented here.

## Proposed trust boundaries

The Android client is an untrusted presentation layer. It may request an operation and display the server-confirmed result, but must never submit a balance, authoritative price, Beans credit, Diamond debit, creator share, PK score, withdrawal completion or transaction status.

Proposed server-only operations:

| Operation | Responsibility | Client access |
|---|---|---|
| get_my_wallet_summary | Aggregate the authenticated user's own ledger entries by currency and bucket | Authenticated read |
| get_my_wallet_history | Return sanitized, paginated entries for the authenticated user only | Authenticated read |
| request_withdrawal | Create a request only after approved eligibility checks; does not mark paid | Disabled until policy approval |
| post_gift_event | Validate Live session/catalogue and atomically post approved sender debit and creator credit | Disabled until gift policy approved |
| settle_withdrawal | Verify provider evidence and post final settlement | Trusted server only |
| reverse_wallet_event | Append compensating entries referencing original event | Trusted server/admin workflow only |

Do not expose a generic arbitrary-account posting RPC to authenticated clients. A service-role-only internal routine may be called only by narrowly scoped server handlers after validation. The service-role key must never be shipped to the app.

## Posting invariants

Every journal transaction is denominated in exactly one currency. Its entries must sum to zero:

SUM(wallet_entries.amount_delta) = 0

Positive delta credits an account; negative delta debits it. The account's currency must equal the transaction's currency. Available, held and pending are separate buckets. A movement between buckets is represented by two opposite entries in one balanced transaction.

For every post operation:

1. Authenticate and derive actor identity from verified server context.
2. Validate the event, ownership, eligibility, source state and server-controlled configuration.
3. Acquire row locks on all affected accounts in deterministic account-ID order.
4. Re-read available balances under lock and reject any debit that would make an available user account negative.
5. Validate currency equality and zero-sum journal entries.
6. Insert immutable transaction header and all entries atomically.
7. Enforce uniqueness of source event and idempotency key. A retry returns the already committed outcome and does not post again.
8. Commit before returning success or emitting downstream Live/PK events.

A multi-currency gift (Diamonds debited, Beans credited) is not one zero-sum currency transaction. It is a group of separately balanced per-currency transactions linked by one transaction_group_id and one source event. The relationship does not establish a conversion rate. The two postings must be atomic together, and must not be enabled until a founder-approved gift accounting formula exists.

## Balance and history read model

Balances must be derived from ledger entries, grouped by the authenticated user's account and currency/bucket. A cached projection may be added later only if updated transactionally and rebuildable from the immutable journal.

The read response should expose only the user's own data:
- Beans: available, held, pending and lifetime credited totals where policy defines them.
- Diamonds: available, held and pending.
- SVIP Points: available, held and pending, kept separate from Beans and Diamonds.
- Creator History: event type, user-relative direction, currency, amount, status, canonical UTC timestamp, local display timestamp/timezone, and a safe reference label.
- Gift sent/received views should be user-relative. Do not reveal another user's private balances, payout details, internal risk notes or full journal metadata.
- Game history may show non-financial match metadata while games remain free. Stake/loss/profit/winnings fields must not be fabricated or inferred from a client result.

Raw transaction metadata must be treated as private server data. Do not return it wholesale from a history endpoint. Return an explicit allowlist of safe fields only. Use pagination by (created_at, id) and stable ordering; preserve the canonical UTC timestamp.

## Withdrawal lifecycle

A withdrawal request is a workflow record, not a ledger debit and not proof of payment. The founder must approve eligibility, KYC, minimum/maximum limits, fees/tax, provider, hold/reservation semantics, review roles, rejection/cancellation and payout timing before implementation.

If the owner approves a reservation rule, approval may move Beans from AVAILABLE to HELD in a balanced transaction. If no reservation policy is approved, do not invent one. A request becomes PAID only after verified provider settlement evidence and an atomic settlement journal transaction; the database must not allow a client to mark it paid.

## Security and privacy

- RLS is a second boundary, not a replacement for server validation.
- Users may select only accounts, entries, transactions and withdrawal requests associated with their own auth UID.
- Client roles receive no direct journal writes. Verify actual grants and default privileges before any deployment.
- Staff/admin access must be role-based, least-privilege and audited; never infer authority from a profile field or client flag.
- Append-only transaction headers and entries; corrections use new compensating transactions.
- Do not expose system-account counterpart entries or private transaction metadata to ordinary users.
- Do not include bank account numbers, provider secrets, KYC documents or sensitive support notes in user-readable history metadata.
- Rate-limit and monitor wallet read/write endpoints; use generic client-facing errors while preserving detailed server audit logs.

## SQL draft review notes

The accompanying supabase/drafts/creator_wallet_ledger_proposal.sql is wrapped in BEGIN ... ROLLBACK so executing the file as written makes no persistent schema changes. It is a schema sketch only. It intentionally does not grant client writes or create a posting RPC.

Before any future migration is proposed for staging:
- Validate PostgreSQL/Supabase version and extension availability.
- Review existing schema/table grants and default privileges.
- Verify auth.users foreign-key deletion semantics and user deletion/retention policy.
- Add deferred/transaction-level balance validation or ensure the only insertion path is a rigorously tested posting routine.
- Add server-only function permissions, strict search_path, safe metadata allowlists and staff audit controls.
- Confirm RLS behavior with real authenticated users and service-role paths.
- Review append-only triggers and a controlled archival/retention strategy.
- Test backup/restore and ledger reconciliation.

## Required automated tests

1. User A cannot read User B's account, entries, transaction header, withdrawal request or history.
2. No anon/authenticated client can insert/update/delete financial rows.
3. A forged user ID, account ID, currency, amount, status, event ID or creator credit is rejected.
4. Every posted transaction balances to zero within its currency.
5. An entry cannot reference an account of a different currency.
6. Concurrent spends cannot overspend AVAILABLE.
7. Duplicate idempotency/source event retries cannot double debit or credit.
8. Multi-currency gift group is atomic; failure of either currency posting rolls back both.
9. Reversals preserve original rows and reconcile exact balances.
10. Withdrawal REQUESTED/APPROVED/PROCESSING is never displayed as PAID.
11. User history is sanitized, paginated, timezone-labelled and stable under equal timestamps.
12. Rebuild from journal exactly reproduces all account projections.
13. Creator subscription revenue rules remain separate from gift/Beans rules.
14. Games remain free; no financial game history is created without a separately approved and implemented mode.

## Founder approval gates

Before implementation, explicitly approve the currency catalogue/account semantics, gift catalogue/pricing, Diamond debit, creator Beans credit and platform allocation, holds/reversals, creator eligibility, withdrawal and KYC rules, staff permissions, and any game monetization. The existing approved 70/30 creator-subscription split applies only to creator-subscription revenue and must not be copied into gift accounting.
