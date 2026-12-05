# MEEi Creator Center — Source and Data Readiness Audit

Audit date: 2026-12-06  
Repository: `merlinbigolive/MeetApp`  
Working branch: `feature/meei-product-v6-profile-integration`  
Pull request: #40 (Draft, open, unmerged)

## Decision and scope

The Profile's subscription-holder **Creator Panel / Creator Center** is a creator-facing dashboard and is separate from the Main Admin Panel.

The original Creator Center UI/source must be reused if located. This audit does not authorize creating a replacement dashboard, changing PRODUCT v6 styling, adding new visual elements, enabling payments, or changing production data.

## Source search findings

The following accessible sources were inspected:

- Main repository tree and code on the active PR branch.
- `src/screens/CreatorProfileScreen.tsx` and `src/types/creatorProfile.ts`.
- `src/data/demoCreatorProfile.ts`.
- The separate `merlinbigolive/PRODUCT` repository root and its available files.
- Saved MEEi project handover documents and prior project context.

No complete original Creator Center dashboard component, screen, screenshot, HTML prototype, or archived source file was verified in those sources.

The existing `CreatorProfileScreen.tsx` is a creator profile/subscription presentation component, not the requested earnings and activity dashboard. Its subscription selection handler explicitly refuses to activate a tier without secure server-side payment verification. It must not be mistaken for a completed Creator Center.

The repository document `docs/MEEI_CREATOR_MONTHLY_SUBSCRIPTIONS.md` describes a separate fan-to-creator subscription product and its creator-facing subscription analytics. That product is not the same as the Creator Center's Beans / Live salary reporting. Keep subscription earnings and Live Gifts / Beans as separate accounting streams.

## Creator Center requirements to preserve

The creator-facing dashboard is intended to show read-only, authoritative information:

- Creator subscription status and validity.
- Beans balance and Beans earnings / credit history.
- Live activity: verified live days and hours.
- Target and activity progress, including Premium eligibility and an Apply action where eligible.
- Monthly Live Salary Report, with month-wise results and Beans credit status.
- Withdrawal history and current account / benefit status.

Creators must not be able to edit or self-approve Beans balances, salary calculations, withdrawal records, VIP/SVIP entitlements, or verification. Administrative changes require authorized server-side roles and audit history.

## Backend evidence and gaps

The active branch includes `public.live_sessions` for verified broadcast presence. Its documented fields include `started_at`, `last_heartbeat_at`, `ended_at`, and `status`. The discovery policy treats a session as current only while its heartbeat is newer than 90 seconds. This table supports Live presence/discovery; by itself it is not a finalized monthly salary ledger or proof of eligible billable duration.

The active branch search did not identify a verified Beans wallet/ledger, monthly salary calculation ledger, creator withdrawal-history ledger, or Creator Center API contract. Do not display fabricated balances, earnings, salary, live-day/hour totals, or withdrawal states. Do not infer salary eligibility solely from current Live discovery rows.

The saved project handover contains these known approved salary-chart rows at ₹0.50 per Bean:

| Target (Beans) | Salary | Hours/month | Days/month |
| ---: | ---: | ---: | ---: |
| 5,000 | ₹2,500 | 40 | 15 |
| 10,000 | ₹5,000 | 40 | 15 |
| 15,000 | ₹7,500 | 40 | 15 |

The handover explicitly warns that the full chart may have additional rows and must be recovered from the latest approved source rather than guessed. These rows are reference evidence only; they do not prove that a salary engine or ledger is implemented.

## Safe integration order

1. Locate and verify the exact original Creator Center source before mounting or editing its UI.
2. Map each displayed field to an existing authoritative table/RPC or a separately reviewed backend design.
3. Verify the Beans ledger, live-duration accounting, salary eligibility rules, monthly calculation, credit status, and withdrawal history with positive and negative authorization tests.
4. Ensure creators have read-only access to their own records; deny client-side writes and self-approval.
5. Keep administrative salary/Beans/entitlement actions role-scoped and auditable.
6. Keep payments and payouts deferred. Do not apply SQL or write to production without explicit founder approval.
7. Only then connect the existing Creator Center UI without changing its layout, colours, typography, spacing, icons, or interactions.

## Current conclusion

**Creator Center UI integration is blocked on locating its original source and verifying authoritative Beans / salary / withdrawal data.** No replacement UI has been created. No production database changes, migrations, payment activation, or PR merge have been performed.

## Extended source-location pass (2026-12-06)

A second repository-wide pass inspected the complete recursive file tree of `merlinbigolive/PRODUCT`, including:

- `CreatorProfileScreen.tsx`
- `AdminSubscriptionPanelModal.tsx`
- `creatorProfile.ts`
- `MEEi Creator Profile v6 Complete Documentation.markdown`

The PRODUCT documentation explicitly describes `AdminSubscriptionPanelModal` as an **administrative subscription control panel** for MAIN_ADMIN / COUNTRY_ADMIN actions (master subscription switch, VIP/SVIP plan settings, regional scope checks and tier assignment). It is not the creator's personal Creator Center / earnings dashboard. Do not mount it as a creator-facing dashboard or expose its controls to creators.

The PRODUCT package file map contains no Creator Center, Creator Earnings, Beans Ledger, Live Salary Report or Withdrawal History screen/component. The complete recursive tree of the active MeetApp PR branch likewise contains no dedicated Creator Center screen/component or salary/withdrawal ledger module.

A further saved-Library search found the MEEi master handover and other profile/live UI prototypes, but no separately archived Creator Center implementation. The handover preserves the known salary chart rows listed above; it is not a UI source or an authoritative runtime ledger.

## Explicit non-equivalence safeguards

- `CreatorProfileScreen.tsx` = profile presentation and membership/subscription UI.
- `AdminSubscriptionPanelModal.tsx` = administrator-only subscription configuration / assignment UI.
- Creator Center = creator's own read-only activity, Beans, salary and withdrawal dashboard.

These three are not interchangeable. The first two must not be relabelled or repurposed to simulate the third.
