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


## Source located — correction to earlier conclusion (2026-12-06)

The founder supplied the exact original repository: `merlinbigolive/CREATOR`. The earlier conclusion above that the original UI source had not been located is superseded by this verified discovery.

- Original repository: https://github.com/merlinbigolive/CREATOR
- Verified default-branch commit: `58f9abe8cf2aba8f6839ce5f4af3809d1e831f9d`
- The root tree contains all seven screen modules, the navigator, shared components, theme, types, demo data, adapter, README, and package configuration.
- Root `index.ts` exports all seven screens.
- The original repository has not been modified. All reads were read-only.

### Exact preservation requirement

All seven original screens, shared components, labels, text, styling, theme tokens, spacing, icons, effects, animations, and navigation features are frozen. No screen or component may be deleted, renamed, visually altered, or rewritten as part of integration. Work must happen in the MEEi feature branch and preserve the original source as an untouched backup. If a required repair cannot be isolated outside the original UI files, obtain explicit founder approval before changing those files.

### Verified technical blockers (source inspection only)

1. The repository's actual source files are at its root, while README and relative imports assume a nested `src/` layout. A safe integration copy must reproduce the expected directory structure or provide compatibility modules; do not edit the original UI files just to resolve paths.
2. `creatorCenterAdapter.ts` imports `PremiumApplicationPayload` and `PremiumApplicationResult`, while the checked-in `creatorCenter.ts` declares `PremiumApplicationRequest` and `PremiumApplicationSubmissionResult`. The adapter implementation also uses payload/result fields that do not match those declared interfaces. This is a type-contract blocker, not permission to change screen UI.
3. `PremiumEligibilityScreen.tsx` submits `creatorId`, `publicUserId`, `preferredCategory`, and `contactNote`; the checked-in request interface has a different shape. Resolve through a reviewed adapter/type compatibility layer while preserving the screen's visible text and behavior.
4. `CreatorCenterNavigator.tsx` defaults to a hard-coded demo creator ID and the default service is `DemoCreatorCenterAdapter`. The demo adapter returns sample data and queues a preview-only application response. It is not a production authenticated Supabase adapter and must never be presented as live creator balances or a real submitted admin application.
5. The current source tree contains no verified production Creator Center data service for Beans ledger, salary, withdrawals, live-hour qualification, or creator entitlement. Backend data mapping remains blocked pending authoritative server-side sources and approved schema/RPC design.
6. The standalone kit's root `App.tsx` imports `./src/navigation/CreatorCenterNavigator`, but the navigator is at repository root in the verified tree. This is another packaging/path mismatch; preserve the original source and resolve in the integration copy.

### Safe next steps

- Preserve the entire original repository tree and UI files unchanged in a separate MEEi integration copy.
- Normalize the integration copy's directory layout and import paths outside the original repository.
- Build and typecheck the adapter/type contract in isolation; do not change any visible strings, UI state design, or screen behavior.
- Keep production mounting disabled until authenticated creator scoping and authoritative read-only data sources are verified.
- Do not create demo-to-production fallbacks, fabricate balances, or accept creator-controlled salary/Beans/VIP/SVIP/verification values.
- No SQL, migrations, production writes, payment activation, PR merge, or UI modifications are authorized by this audit update.

This section supersedes only the earlier statement that the original Creator Center source could not be found. The prior backend-data gaps and no-production-write restrictions remain in force.


## Profile navigation connection (2026-12-06)

The original Creator Center kit has been copied into the MEEi feature branch under `src/creator-center-kit/` using its original seven screen files, theme, shared components, and navigator. The original `merlinbigolive/CREATOR` repository remains untouched.

- MEEi User Profile Settings now includes a `Creator Center` menu action.
- The action requires an authenticated `currentUserId` and opens the Creator Center navigator with that ID passed as `authenticatedCreatorId`.
- Creator Center opens as a full-screen route; the MEEi bottom tab bar is hidden while it is open.
- Its existing Home/back navigation returns to the MEEi app Profile.
- No existing Profile controls, screen sections, labels, theme, media, or functionality were removed or replaced.
- All seven original Creator Center screen files and original shared component files were copied byte-for-byte from the verified original repo. Compatibility work is isolated to the copied type/adapter layer and a components barrel wrapper for the original KPI prop contract.

### Important runtime limitation

The current Creator Center adapter is still the original demo-preview adapter. Its own UI banner identifies the returned values as sample placeholders. Passing the authenticated user ID now scopes the navigation handoff only; it does **not** make the demo snapshot authoritative user data. Beans, salary, withdrawals, live qualification, subscription entitlements, and Premium applications are not yet connected to verified production server records. Premium application submission remains preview-only. Do not treat demo balances or preview tickets as real.

No production database changes, SQL migrations, payout/payment changes, or authorization grants were made. The PR remains draft/unmerged. No GitHub Actions workflow run was returned for commit `ce5a811ffbdc45f492f9fd6b2d36d893af474852`; therefore no CI/typecheck/Android build pass is claimed.


## Compatibility repair pass (2026-12-06)

A compatibility-only repair pass was committed after the initial copy. The original seven screen files and original shared UI component implementations remain untouched.

- Added compatibility aliases to the copied Creator Center types for the Premium application payload/result fields used by the supplied screen.
- Added the optional internal account ID field to the copied account summary type. The demo fixture does not invent or populate an authenticated ID; the preview adapter therefore fails closed when a demo application is attempted.
- Added the screen-expected `iconName` and `requirementLabel` benefit aliases to the demo fixture/type contract.
- Added `KpiMetricTileCompat.tsx` as a non-visual prop adapter. It maps the supplied Home screen's prop names and responsive width to the original `KpiMetricTile`; the original tile component and styles are unchanged.
- Updated only the copied component barrel to expose that adapter.

Compatibility commits after the preserved kit copy:
- `5e471c16c20619bb2114c7b6f04833c838f11c1c` — copied type compatibility.
- `4a98eb9cfaf3d695fd0cc8122f87b05eb9247cb5` — demo benefit aliases.
- `107e2a3da06d2dfd14828e7291ae24854c9ad85c` — component barrel adapter export.
- `1f65ead23562cb8a702702cedb6db05c63d0a900` — responsive KPI compatibility adapter.

These are source-level compatibility repairs only. They do not establish a successful TypeScript check, runtime test, or Android build. GitHub Actions returned no workflow runs for the latest compatibility commit. The integration PR remains draft/unmerged.

### Remaining blockers

1. Replace the demo adapter only after an authenticated, server-authoritative, read-only Creator Center service exists for the signed-in creator.
2. Establish approved server-side records/contracts for Beans ledger, eligible live days/hours, salary statements, withdrawal history, subscription entitlements, and Premium applications.
3. Keep Premium submission fail-closed; the preview adapter must never generate a real-looking application ticket or claim an application reached Admin.
4. Run TypeScript, unit/integration/security tests, and Android release build in a configured workflow before claiming readiness.
5. Keep all production Supabase migrations/writes, payment activation, payouts, and PR merge out of scope without explicit approval.

This compatibility section supersedes the earlier list items describing the screen/type and KPI prop mismatches as still unaddressed. It does not supersede the data-source, security, verification, or no-production-write restrictions.


### Additional service-injection blocker (2026-12-06)

A focused review of the Premium application screen found that `PremiumEligibilityScreen.tsx` imports and calls `defaultCreatorCenterService` directly. It does not consume the `service` instance injected into `CreatorCenterNavigator`. Therefore, even after a future authenticated read adapter is supplied to the navigator, the Premium application action would still bypass that injected service and call the demo adapter.

This is not a production-ready application submission path. Before enabling Premium applications, resolve the service-injection contract without changing the screen's visible design or labels, and test that the authenticated creator identity is derived server-side. Until then, Premium submission remains disabled for production and preview-only behavior must not be represented as a real Admin submission.


## Authenticated-route fail-closed hardening (2026-12-06)

A security review found that the Profile passed a real `currentUserId` to Creator Center, but the Navigator defaulted to a hard-coded demo creator ID and the demo adapter. That could show placeholder creator balances and salary data inside an authenticated app route. This has now been corrected in the copied integration layer.

- Removed the Navigator's hard-coded demo creator ID default.
- The Navigator now defaults to `UnavailableCreatorCenterService`, not the demo adapter.
- Missing authenticated identity fails closed.
- Any snapshot marked `isDemoPreview` is rejected by the authenticated Navigator and is never rendered as a creator's real account.
- Loading errors render a safe unavailable message; there is no silent demo fallback.
- The original Premium screen imports a stable `defaultCreatorCenterService` proxy. The Navigator now points that proxy at its injected service so a future authenticated adapter is shared for snapshot reads and Premium application submission.
- Demo adapter application submission now always returns `acceptedForReview: false`, an empty reference, and an explicit message that no application was sent to Admin.
- The original `PremiumEligibilityScreen.tsx` and all seven original UI screen files were not edited in this hardening pass. The original visual design and copy remain unchanged.

Relevant commits:
- `c8da4d7a14c3efe6e072f3335fbb7f73533bd9d2` — fail-closed adapter and demo submission rejection.
- `a4ed0f45fd3032e4387e0826a0655ff966f5bd69` — authenticated Navigator blocks demo snapshots and wires service proxy.
- `aad4b8e5f8732428ae1d7c7354b65c3b2e431103` — remove unused import.

### Current Supabase read-only recheck

The linked project was inspected read-only. Current application tables include `public.profiles`, `public.subscriptions`, and `public.live_sessions`, but no verified Creator Center Beans ledger, monthly salary statement ledger, withdrawal history, Premium application, or creator VIP/SVIP entitlement data source was found. The `live_sessions` presence table and general subscription records are not sufficient substitutes for those authoritative domains.

No rows, profile/media objects, policies, schema, migrations, or production data were changed. Security and performance advisor results also contain findings elsewhere in the wider app; they were not modified as part of this focused Creator Center task.

### Verification boundary

Source-level checks confirmed:
- no hard-coded demo creator ID remains in the Navigator;
- authenticated route rejects snapshots marked demo;
- default service is unavailable/fail-closed rather than demo;
- demo Premium submission cannot report success;
- the original Premium screen still calls the stable proxy and was not edited.

These are source inspections, not an executed TypeScript check or runtime test. No successful TypeScript, automated test, Android export/build, or APK artifact is claimed. GitHub Actions returned no workflow runs for the current branch commits.


### Preservation verification after hardening

Compared GitHub blob hashes between the original integration-copy commit `5f0a1162f37fd6bf46b2394a63d1902e99cd8943` and the current feature branch. All seven copied Creator Center screen files have identical blob hashes, including `PremiumEligibilityScreen.tsx`; the original `KpiMetricTile.tsx` component also has an identical blob hash. The compatibility adapter is separate from the original component.

The latest Supabase table check was metadata-only. It did not select creator/user rows or inspect profile media objects. It found no Creator Center-specific Beans, salary, withdrawal, or Premium-application table among the current application schemas. No database changes were made.


## Live catalog and authenticated-route recheck (2026-12-06)

### Live Supabase catalog evidence

A read-only query of the linked production project's current table catalog found 25 base tables across `public` and `creator_private` schemas, with **no tables in `creator_private`**. The visible public table inventory includes `live_sessions`, `subscriptions`, `profiles`, social/feed tables, messaging, and moderation tables, but no authoritative Beans ledger, creator salary statement, withdrawal ledger, creator entitlement ledger, or referral commission ledger.

This confirms that the Creator Center accounting schema in the repository is still a proposal and has not been deployed to the linked production project. The absence of those tables means the app must not derive or display real balances, salary or referral commission from unrelated profile, subscription, or Live discovery tables.

### Authenticated route source recheck

The active branch's copied `CreatorCenterNavigator` defaults to `unavailableCreatorCenterService`. It requires an authenticated creator navigation identity, rejects any snapshot marked `isDemoPreview`, and renders a safe unavailable state when no real snapshot is returned. The adapter's unavailable implementation throws for snapshot retrieval and explicitly rejects Premium application submission; the demo adapter is separate and is not the authenticated route default.

The authenticated creator ID passed by navigation is documented as context only, not an authorization credential. A future production service must derive the actor from the verified Supabase session and enforce own-record access server-side.

### Referral and earnings accounting boundary

The newly discussed direct-host referral commission model is not yet an implemented accounting policy or ledger. Before it can be calculated, the business rules must be versioned and resolved for:
- the exact host gift settlement amount and the host's creator share;
- the MEEi platform share used as the referral commission base (current proposal: commission is a percentage of MEEi's 50% share, not total gift value);
- direct referral attribution at host onboarding, immutable referrer ownership, and prevention of self-referral/reattribution;
- target tiers, including whether each percentage applies to the entire monthly eligible platform share or only the marginal band;
- monthly cycle, reversals/refunds, eligibility exclusions, caps, rounding, payout hold, and country/tax treatment.

The current suggested bands (10%, 12%, 15%, 20%) are a product proposal only. They must not be treated as final executable rates until the founder approves the exact tier boundaries and calculation method. Sender Beans rewards and Beans-to-currency conversion remain deferred and are not part of this phase.

### Verification and non-actions

- The live catalog query was SELECT-only. No production DDL/DML, schema, grants, RLS, functions, data, or settings were changed.
- The source recheck did not modify the original Creator Center UI or its preserved backup repository.
- No Creator Center financial data service, salary engine, referral commission engine, withdrawal execution, or payment integration is claimed complete.
- CI checks passed for the current branch commit at the time of this recheck, but this does not replace local database tests, two-account authorization tests, or Android device/release verification.
