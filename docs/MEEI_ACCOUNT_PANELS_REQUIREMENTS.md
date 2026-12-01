# MEEi Account Panels — SVIP Panel and Creator Center

## Founder-approved account-wide navigation requirement

Every MEEi user account must have both of these dedicated destinations available:

1. **SVIP Panel** — visible and reachable from every user's own account/profile area. It must show the SVIP pack catalogue, current SVIP status (if any), remaining SVIP Points, included benefits, privilege costs, expiry/validity and relevant transaction or usage history where available. Users without an active SVIP pack must still be able to open the panel and view the available plans and benefits. SVIP-only actions must remain locked unless the account has the required active entitlement and sufficient points.
2. **Creator Center** — visible and reachable from every user's own account/profile area, including users who have not yet become creators. It is the central place for creator onboarding/status, creator tools, content/live performance and eligible creator earnings or analytics as those features become available. Show onboarding or eligibility steps when a user is not yet eligible; do not hide the Creator Center merely because the user is not currently a creator.

## Access and safety rules

- These are account-wide navigation requirements, not a grant of SVIP privileges, creator status, monetization eligibility, moderation authority or payout eligibility.
- Each feature inside either destination must enforce its own server-side entitlement, role, eligibility, safety and authorization checks. Never rely only on hidden/disabled client UI.
- A user must only see their own private SVIP balance, usage/transaction history, creator analytics and earnings information. Staff access must follow the approved owner/admin role and audit policy.
- Do not expose another user's private balances, earnings, analytics or account data.
- Do not activate billing, SVIP checkout, Diamond grants, creator earnings, commissions, withdrawals or payouts merely by adding these panels. Existing monetization/payment guardrails remain in force and require separate founder approval.
- Keep both destinations discoverable and consistently named in the account/profile navigation on supported app layouts. Do not replace or remove existing Public Feed, Search, Live or Games navigation.

## Creator Center — personal Wallet and separate Creator History

Every user's **Creator Center** must contain that same user's **Wallet**. This applies to every account; users do not need to be approved/active creators merely to see their own wallet section. A user must never see another account's balances or financial records.

### Wallet overview
- Show the user's **Beans income** clearly, with the applicable total/period context labelled so users can understand what the figure represents.
- Show the user's **available Diamonds** as a separate balance.
- Keep Beans, Diamonds and SVIP Points as distinct currencies/balances. Never combine them, silently convert them, or label one as another.
- Where relevant, show pending, available and completed amounts separately; do not present pending or held amounts as withdrawable/available.
- The wallet must show a clear transaction/history entry point and useful balance refresh state.

### Separate Creator History
Provide a dedicated **Creator History** screen/section under Creator Center, separate from the wallet summary. It must list the user's own transactions/events with clear type labels, including:
- Beans withdrawals (including request, processing, success, rejection/failure where applicable);
- gifts sent/gifting and gifts received;
- game-play entries, with stake/entry amount where applicable and the resulting **loss** or **profit/winnings** shown separately;
- other Beans/Diamonds wallet credits or debits when they occur.

Each history entry must show its **date and time**, transaction/event type, relevant currency and amount, direction (credit/debit), and outcome/status. For game entries, show the amount played/staked and the final loss or profit/winnings distinctly; do not describe a stake as profit. Provide transaction detail/reference where available, and support chronological browsing/filtering by type and date. Use a consistent, clearly labelled timezone (prefer the user's local display timezone) and preserve the canonical server timestamp for audit.

### Financial correctness and safeguards
- Balances and history must be backed by server-authoritative, append-only ledger/event records; the client must never calculate or write financial truth.
- Each event must be idempotent and auditable. Corrections must create explicit reversal/adjustment entries; never silently edit or erase completed financial history.
- A withdrawal request must be clearly distinguished from an approved, processed and completed withdrawal. Do not promise or enable withdrawals unless eligibility, limits, KYC, payout rails and owner-approved payout rules are implemented.
- Gift history must distinguish sent from received and must not confuse gift value, Beans debited, or creator earnings.
- Game history must accurately reconcile entry/stake, outcome, loss and profit/winnings. Do not invent game rewards or credit balances from client-reported outcomes.
- Apply row-level authorization so each user can read only their own wallet and history. Restrict staff access by the approved owner/admin permissions and audit policy.
- Adding wallet UI/history does not activate Beans/Diamond transfers, withdrawals, creator earnings, commissions, payments or payouts. Those remain disabled until separately approved and implemented securely.

## SVIP catalogue reference

The current founder-approved SVIP catalogue is maintained in `docs/MEEI_SVIP_PACKS_AND_PRIVILEGES.md`. SVIP 3 is ₹50,000 for 30 days and includes 1,000 SVIP Points plus 20,000 Diamonds as part of the same package price; the Diamonds are included, not an extra charge. SVIP 1 and SVIP 2 pricing and allocations remain as recorded in that source-of-truth document.

## Implementation status

This file records product requirements only. It does not claim that the two panels have already been implemented in the Android app. Implementation must be tested against account types, users with and without active SVIP, creator eligibility states, authorization boundaries and existing navigation before release.
