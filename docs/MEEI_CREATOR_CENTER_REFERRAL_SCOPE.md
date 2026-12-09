# MEEi Creator Center — Referral Commission Scope

## User-facing scope
- Display only creators personally invited by the signed-in account.
- Exclude indirect/downline network activity entirely.
- Commission amounts, progress, payout status and INR equivalents must come from a server-authoritative ledger.
- The user-facing Creator Center is read-only. No manual edits to earnings, milestones, rates or payout status.
- The UI must reject demo preview payloads and any payload containing indirect referrals or editable commission records.

## Separation of duties
- Admin review, rate/policy configuration, corrections, approvals and payout controls belong in the separate Admin Panel.
- The user-facing Creator Center must not import or render AdminReferralCommissionSection.
- The standalone referral kit's demo service and hardcoded Bean-to-INR conversion helper are not used by the MEEi app integration.

## Unconfigured policy behaviour
- Do not calculate or display estimated earnings when the server ledger or approved policy is unavailable.
- Show the explicit unavailable state instead of zero balances or sample creator rows.
- Do not infer a commission percentage, Bean conversion rate, milestone target or payout timing from preview fixtures.