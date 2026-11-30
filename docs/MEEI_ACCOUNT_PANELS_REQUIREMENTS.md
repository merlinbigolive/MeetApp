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

## SVIP catalogue reference

The current founder-approved SVIP catalogue is maintained in `docs/MEEI_SVIP_PACKS_AND_PRIVILEGES.md`. SVIP 3 is ₹50,000 for 30 days and includes 1,000 SVIP Points plus 20,000 Diamonds as part of the same package price; the Diamonds are included, not an extra charge. SVIP 1 and SVIP 2 pricing and allocations remain as recorded in that source-of-truth document.

## Implementation status

This file records product requirements only. It does not claim that the two panels have already been implemented in the Android app. Implementation must be tested against account types, users with and without active SVIP, creator eligibility states, authorization boundaries and existing navigation before release.
