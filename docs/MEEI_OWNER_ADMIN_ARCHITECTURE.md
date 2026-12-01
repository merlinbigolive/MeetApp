# MEEi Owner-Controlled Admin Architecture

Status: approved product requirement; architecture baseline only. This document does not apply a database migration, change production configuration, or grant any production access.

## Product objective

MEEi must be operable by its owner from a secure Admin Panel after launch. Existing feature behaviour, business rules, pricing, limits, presentation, moderation settings, and feature availability should be remotely configurable wherever a safe configuration can express the change. Routine operational changes must not require an app release or source edit.

A genuinely new capability, native permission, platform SDK, database structure, or security-sensitive algorithm may still require engineering and a tested release. Once introduced, it should expose its safe operational settings in Admin Panel.

## 1. Control-plane architecture

Use a server-authoritative control plane, separate from the mobile presentation layer:

1. Admin web interface: owner and delegated staff workflows.
2. Authenticated admin API: validates identity, role, permission, input schema, and requested state transition on every write.
3. Configuration service: typed, versioned configuration documents grouped by domain.
4. Supabase database: source of truth for settings, roles, entitlements, moderation decisions, and audit records.
5. Edge/server functions: all privileged operations; never trust a client-supplied role or owner flag.
6. Mobile app: fetches published, non-secret configuration; applies safe defaults when offline and refreshes on version/realtime updates.

The mobile client must never receive service-role keys, payment-provider secrets, OAuth client secrets, signing keys, or other privileged credentials.

## 2. Admin modules and owner controls

- Dashboard: user growth, active users, content activity, Live activity, purchases, subscriptions, payouts, errors, and operational alerts.
- Users: search, account status, verification review, suspensions, bans, appeals, role assignment, and account history.
- Content & safety: post/Reel/comment review, reports, takedowns, appeal outcomes, moderation queues, blocked terms, rate limits, and feed eligibility.
- Feed & discovery: ranking weights and safe bounds, eligible content types, featured sections, country/age availability, and rollout controls.
- Live: host eligibility, Live availability, room limits, moderation actions, gift catalog availability, and operational safety limits.
- Games: enable/disable, supported game list, matchmaking and room limits, and game-specific configurable rules.
- Plans & VIP: plan visibility, price, duration, benefits, eligibility, verification workflow, and offer availability.
- Payments & payouts: provider status, transaction lookup, refund/payout workflow, reconciliation, fee configuration where legally and contractually permitted, and immutable transaction history.
- Creators & referrals: creator eligibility, personal referral attribution, commission rate within approved policy, monthly targets, and payout status.
- App experience: themes, banners, home sections, labels, announcement content, maintenance notices, and supported layout variants.
- Notifications: templates, audience filters, scheduling, quiet hours, rate limits, and delivery reports.
- Security & staff: staff invitations, least-privilege roles, MFA requirements where supported, session revocation, audit search, and suspicious activity alerts.
- Platform operations: feature switches, regional availability, maintenance mode, operational limits, policy links, and service health.

## 3. Configuration model

Store settings as typed, versioned domain documents, not scattered hard-coded constants. Each setting must define:
- stable key and owning module;
- type, schema, allowed range/enum, and validation rules;
- default and currently published value;
- public-to-client versus server-only visibility;
- environment and optional country/segment scope;
- editor permission and whether second-person approval is required;
- version, editor, timestamp, reason, and rollback reference.

Configuration updates must be validated server-side, atomically published, versioned, auditable, and reversible. Clients must reject malformed/unknown config and use safe defaults. Cache only non-secret published settings. Add staged rollout and emergency disable for risky features.

## 4. Identity, authorization, and audit

- Establish the owner identity from a trusted, server-managed allowlist/claim; never from a client-editable profile field.
- Use deny-by-default RBAC with separate permissions for read, edit, publish, approve, refund, payout, verification, moderation, and staff administration.
- The owner retains the top-level authority; delegated staff receive only the minimum permissions required.
- Require re-authentication/MFA for high-impact actions when supported.
- Record actor, action, target, before/after values (redacting secrets and personal data), timestamp, reason, request/correlation ID, and outcome in append-only audit history.
- Protect audit records from ordinary admin update/delete operations and alert on unusual privileged activity.
- Destructive, financial, security, and owner-role changes should use confirmation and, where appropriate, dual approval.

## 5. Financial and trust boundaries

Admin Panel is an operations interface, not a way to rewrite financial truth. Payments, refunds, commissions, and payouts must be represented by immutable provider events and ledger entries with reconciliation. Corrections use explicit adjustment/reversal entries, never editing settled transaction history. Provider secrets stay server-side. Require idempotency, limits, approval rules, and audit trails for money movement.

Verification decisions must preserve submitted evidence access controls and record reviewer, outcome, and reason. Never expose identity documents to general staff or the mobile public configuration endpoint.

## 6. Approved MEEi policy constraints

These constraints must be represented as policy/configuration with server-side enforcement, not merely editable UI text:

- Custom VIP approved prices: 6 months ₹3,999 and 1 year ₹7,199. Blue-tick verification is granted only after valid identity proof is reviewed and approved. Monthly ₹799 is a reference price, not an approved selected plan.
- Creator referral commission: up to 10% monthly, only for hosts personally invited by the creator and only in months the referred host meets the applicable monthly target. No indirect/downline commission. The direct referral relationship is intended to remain eligible for future qualifying months. Exact target thresholds remain unapproved and must not be invented or activated until the owner approves them.
- Personal referral links may be issued per user; attribution/rewards beyond the approved creator commission policy require explicit owner approval.
- Any new price, commission policy, target, payout rule, or identity-verification shortcut requires explicit owner approval before activation.

## 7. Delivery sequence

1. Inventory the current app screens, Supabase tables/RLS, Edge Functions, existing policies, and hard-coded business rules. Classify each as remotely configurable, privileged server action, or code/native capability.
2. Design and review the RBAC model, owner bootstrap/recovery process, config schemas, audit schema, and threat model.
3. Implement configuration read path with safe defaults and tests; do not expose write endpoints yet.
4. Implement owner-only Admin authentication and read-only dashboard.
5. Add one module at a time with server-side validation, permission tests, audit, rollback, and staging verification.
6. Migrate existing hard-coded settings into config only after parity tests prove current app behaviour is preserved.
7. Run security review, RLS tests, abuse tests, backup/restore drill, and mobile offline/cache tests before production rollout.

## 8. Non-negotiable safety rules

- No production migration, production setting change, secret rotation, payment action, or PR merge without explicit owner approval.
- Never grant admin privileges based solely on a client-side flag, email string supplied by the client, or editable profile column.
- Never ship privileged secrets in the APK or remote config.
- Never make a risky feature globally available merely because its Admin Panel toggle exists.
- Every privileged action must be server-enforced, permission-checked, validated, logged, and testable.
- Keep owner recovery possible if staff accounts are compromised; maintain tested backups and documented recovery procedures.

## 9. Definition of done

The owner can safely manage all supported existing business operations without code changes; delegated staff are constrained by permissions; app clients consume versioned configuration; changes are auditable and reversible; sensitive actions remain server-side; and automated tests prove authorization, validation, rollback, RLS, and offline-safe defaults. New capabilities still require engineering, review, and a tested release, then must expose appropriate operational controls.
