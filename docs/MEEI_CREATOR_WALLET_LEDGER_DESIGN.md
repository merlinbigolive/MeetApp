# MEEi Creator Wallet and Creator History — Backend Design

## Status and scope
This is a technical design baseline for the Creator Center Wallet and Creator History requirements. It is not a production migration and does not activate balances, transfers, earning, withdrawals, SVIP grants, payment collection or payouts. The existing base `schema.sql` currently defines profiles, follows, posts, comments and subscriptions; it does not define a Beans/Diamonds wallet, a financial ledger, creator withdrawal records or creator/game transaction history. Audit any additional migration files and live Supabase schema before implementation.

## User-facing read model
Every authenticated account can open Creator Center and view its own Wallet and Creator History. Creator eligibility does not control visibility of the panel. The read model must distinguish:
- Beans income (label the reporting period and whether it is gross, net, pending or available);
- available Diamonds;
- pending/held amounts, where applicable;
- SVIP Points, which remain a separate privilege balance and must never be mixed with Beans or Diamonds.

Creator History is a separate chronological list with filters for withdrawals, gifts sent, gifts received, game play, other credits and debits. Every row includes server event time rendered in a clearly labelled user-local timezone, event type, currency, amount, credit/debit direction and status. Game rows separately show entry/stake, outcome, loss and profit/winnings; do not treat the stake itself as profit.

## Proposed ledger model (to be reviewed before migration)
Use an append-only, server-owned journal rather than client-editable balance columns as financial truth. A practical relational design can include:
1. `wallet_accounts`: one account per user and currency (Beans, Diamonds; SVIP Points remain a separate domain/ledger if approved), unique on (user_id, currency), with account status and timestamps.
2. `wallet_transactions`: immutable transaction envelope with UUID, idempotency key, event type, source/reference IDs, status, server-created timestamp, and metadata constrained to non-sensitive operational fields.
3. `wallet_entries`: immutable debit/credit journal lines linked to a transaction and wallet account, integer minor units only (no floating-point money/balances), with currency and direction. Enforce balanced postings for transfers and system counterpart accounts where required.
4. `creator_withdrawal_requests`: user request, requested amount/currency, status lifecycle, payout reference, reviewer/processor, decision reason and timestamps. A request is not a completed withdrawal; only a reconciled payout event posts the final debit.
5. Domain event references for gifts and games: preserve gift ID/sender/receiver and game round/match ID, stake/entry, settlement outcome, and the source transaction IDs. Do not duplicate mutable financial truth into UI-specific tables.

A cached balance/read model may be added for performance only if it is transactionally maintained from the journal and can be rebuilt/reconciled. It is never the authority over the journal.

## Server-side operation boundaries
- All credits, debits, settlement, reversals and withdrawal state transitions happen in trusted server-side functions/RPCs with strict authorization. The client may submit a request but never a balance, final game outcome, payout success or ledger entry.
- Use database transactions/row locks or equivalent concurrency control, unique idempotency keys, validated event references and deterministic settlement. Duplicate retries must not double-credit or double-debit.
- Use append-only journal permissions: authenticated clients have no insert/update/delete privileges on ledger tables. Corrections are compensating reversal/adjustment transactions with actor, reason and reference to the original event.
- Enforce RLS so a user can read only their own wallet and Creator History. Any support/admin access is separately permissioned and audited.
- For games, the trusted game server determines result and settlement; record stake, return/winnings, net profit or loss and final status. The accounting formula and any game-specific policy must be explicitly defined and tested before launch.
- For gifts, separately record sender debit, receiver/creator credit (if applicable), platform/system allocation and any hold/fee only after the founder approves the relevant split. Do not assume gift face value equals creator earnings.
- For withdrawals, define eligibility, KYC, minimum/maximum, fees, tax treatment, payout provider, hold period, review and failed/reversed payout handling before enabling. These values are not specified by this design.
- For Diamonds, display the available balance as a virtual-item balance. Do not imply cash value or withdrawal rights unless a separate founder-approved policy and legal/platform review explicitly permit it.
- Beans, Diamonds and SVIP Points are distinct units. No conversion, transferability or cash equivalence is implied by this document.

## Required test coverage before any release
- RLS isolation: user A cannot read or mutate user B's balances, transactions, history or withdrawal requests.
- Client tampering: reject direct writes, forged credits/debits, fabricated game results and payout status.
- Idempotency and concurrency: repeated requests, simultaneous spends, retries, duplicate provider events and race conditions never create negative or duplicated balances.
- Ledger integrity: every posted transaction reconciles; reversals preserve original history; cached balances rebuild exactly from entries.
- Lifecycle: pending/held/available/failed/reversed states render accurately; requested withdrawal is never shown as paid.
- History: date/time timezone display, sorting, filtering, pagination and currency labels; game stake/loss/profit and gift sent/received are distinct.
- Operational: backup/restore, reconciliation alerts, audit logs, rate limits and owner-controlled emergency disable.

## Decisions still requiring explicit founder approval
This design intentionally does not invent:
- what Beans represent, how creator income is calculated, gift revenue splits or platform fees;
- whether Beans are withdrawable, payout eligibility, withdrawal thresholds, schedules, fees or tax rules;
- game-specific stake, prize, loss/profit and settlement formulas;
- any conversion or transfer between Beans, Diamonds and SVIP Points;
- any Diamond-to-cash or other redemption policy.

Do not implement or activate these undecided rules. First inspect the full current Supabase schema/migrations and all existing gift/game settlement flows, then prepare a migration and server-function plan for review. Never apply it to production without explicit founder approval.
