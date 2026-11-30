# MEEi Live Gift Event Contract — Design Only

## Status

This is a proposed server-to-ledger integration contract for future review. It is not an implemented endpoint, database migration, payment configuration, gift catalogue, or authorization to activate gifts monetization. No prices, creator share, platform fee, Beans conversion, holds, or payout rules are defined here.

## Why this contract is needed

The current connected Supabase project has no verified gift posting endpoint or financial ledger. Product specifications refer to confirmed gift events for Live PK scoring and to an authoritative Diamond/earnings ledger, but those services are not currently present in the audited project. A future gift UI must not fabricate a successful send, score, sender debit, creator earning, or history row before the trusted backend confirms it.

## Proposed event envelope

A future server-created gift event should contain:

| Field | Meaning | Authority |
|---|---|---|
| event_id | Unique immutable gift event ID | Server |
| idempotency_key | Unique key for one send attempt; retries return the original result | Server validates uniqueness |
| schema_version | Contract version | Server |
| status | requested, validated, posted, rejected, reversed | Server only |
| sender_user_id | Authenticated sender | Derived from verified JWT, never trusted from request body |
| recipient_creator_id | Gift recipient | Validated against eligible Live session |
| live_session_id | Live session receiving the gift | Server validates active session |
| pk_battle_id | Active PK battle context, if any | Server resolves from authoritative session state |
| catalog_item_id | Selected gift catalogue item | Server lookup |
| catalog_version | Immutable catalogue/pricing version at event time | Server lookup |
| quantity | Positive bounded integer | Server validates |
| created_at | Canonical UTC event timestamp | Server/database clock |
| transaction_id | Linked financial journal transaction | Present only after atomic posting |
| rejection_code | Safe machine-readable failure reason | Server only |

The API request should contain only the user's selected catalogue item, quantity and an idempotency token. It must not accept client-authoritative price, Diamond debit, Beans credit, platform share, score, recipient earnings, or final status.

## Atomic posting rules

A future trusted gift endpoint/database transaction must:

1. Authenticate the sender and derive their user ID from the verified session.
2. Validate the active Live session, recipient, blocks/restrictions, gift availability, quantity bounds and server-owned catalogue version.
3. Resolve the price and currency from server-controlled catalogue data.
4. Verify the sender's available Diamond balance using the authoritative ledger and lock/recheck it against concurrent spends.
5. Determine any creator Beans credit, platform allocation, fees and holds only from a separately founder-approved, versioned business rule. This contract intentionally does not supply those values or formulas.
6. Write the sender debit, any approved creator credit/system allocations, and the immutable gift event in one atomic transaction. If any required posting fails, none of the financial postings may commit.
7. Enforce uniqueness on the idempotency key and source event so retries, timeouts and duplicate requests cannot charge or credit twice.
8. Return a posted/confirmed event only after the transaction commits. A requested or pending event must never animate as a completed gift or update a PK score.

The ledger must preserve separate currency accounts and journal lines. Diamonds debited from the sender and Beans credited to a creator are distinct units; no 1:1 conversion, cash equivalence, or withdrawal right is implied.

## Live PK event integration

- PK scoring and gift-reactive animations may consume only a committed, server-confirmed gift event.
- Score contribution must be calculated by one server-owned, versioned scoring rule, not by the client or an untrusted event payload.
- A gift event ID must be deduplicated across both PK rooms and all viewers.
- Reordered or replayed events must not double-count a score or replay a reward animation.
- If no verified gift event exists, PK gift score remains unchanged; never synthesize a gift from client animation state.

## Reversals, disputes and history

- A refund, chargeback, fraud decision or correction must create an auditable compensating reversal/adjustment referencing the original event. Do not edit or delete the original posted event.
- A temporary hold, release, rejection or reversal is a distinct server event with actor/reason/timestamp and must be shown accurately in the owner's history.
- Gift sender debit, creator Beans income, platform allocation, pending/held amount and any fee must be separate fields/ledger entries once their rules are approved. Gift face value must not be displayed as creator income by assumption.
- Creator History should show gift sent and gift received as separate user-relative views of the same immutable event, with server timestamp and clearly labelled local-time rendering.

## Separate platform-funded rewards

A platform-funded welcome reward is not a gift and must not be attributed to a virtual participant or another user. If approved, it must use a distinct source event type (for example, creator_welcome_bonus), an independent one-time eligibility/idempotency check and a separately approved currency/account posting rule. It must not be implemented until an authoritative ledger exists.

## Security requirements

- No direct client INSERT/UPDATE/DELETE on gift events or journal entries.
- All money-like posting occurs in a trusted server-side function/RPC with strict auth, server-owned configuration, transaction locks and idempotency.
- RLS limits each user to their own wallet and history; admin/support access is separately permissioned and audited.
- Never expose service-role credentials to the app.
- Validate recipient eligibility, sender balance, catalog item, Live session state, moderation/block rules and PK membership on the server.
- Log security-relevant failures without leaking payment secrets or unnecessary personal data.

## Founder decisions required before implementation

This contract does not decide:
- Gift catalogue, item availability, price, or Diamond cost.
- Creator Beans credit formula, platform allocation, fees, or any conversion rate.
- Creator eligibility, hold periods, dispute/chargeback handling and reversal policy.
- Whether Beans are withdrawable, and any KYC, thresholds, taxes, fees, provider, payout schedule or limits.
- PK gift scoring weights, high-value thresholds or any scoring-to-reward relationship.
- Any Diamond redemption or cash equivalence.

## Acceptance tests before any activation

- Forged sender ID, recipient, price, currency, creator credit, score and status are rejected.
- Insufficient balance and concurrent spend attempts cannot overspend.
- Duplicate idempotency keys and replayed provider/domain events never double-charge or double-credit.
- Sender debit, approved creator credit and event record commit atomically.
- User A cannot read User B's wallet, gift history or transaction IDs beyond any explicitly public event presentation.
- PK score is identical across viewers, event-ID deduplicated and derived only from posted gift events.
- Reversals preserve the original event and reconcile balances exactly.
- No live payment, Diamond credit, Beans earning, withdrawal or payout is enabled merely by adding this contract.
