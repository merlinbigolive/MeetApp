# MEEi Profile Backend Contract — Proposal Only

Status: design proposal; NOT an approved migration and NOT applied to Supabase.

This document translates the current PRODUCT v6 profile data needs into a backend contract. It is intentionally separate from UI work. The existing PRODUCT v6 design remains frozen: no layout, colour, typography, spacing, icon, animation, or interaction redesign is authorized by this proposal.

## Safety rules

- Do not execute SQL from this document.
- Do not modify production tables, policies, user rows, storage objects, or existing IDs without explicit founder approval.
- Do not overwrite or backfill existing profile/media records automatically.
- Existing authenticated profiles, profile_media, posts, and follows paths remain authoritative for the fields they already support.
- No client-supplied value may grant verification, VIP/SVIP, creator earnings, Beans, salary, or withdrawal status.
- Keep PR #40 draft and unmerged until implementation and verification are explicitly completed.

## Confirmed existing sources

The read-only schema audit found:
- profiles: authenticated identity, bio, website, activity, privacy, business and country fields.
- profile_media: avatar/cover/post media references and storage paths; positions 0–2.
- posts: published post/video records.
- follows: follow relationships and request state.
- subscriptions: existing product subscriptions, but its current product types do not establish Creator VIP/SVIP entitlements.

The inspected schema did not expose a confirmed persistence source for social links, public profile IDs, profile highlights, featured creator video, favorite shop, Creator Center Beans ledger, salary ledger, or withdrawal history.

## Proposed data contracts (not migrations)

### 1. Social links

Proposed table: public.profile_social_links

Suggested columns:
- user_id uuid — FK to profiles.id, cascade only when an account is legitimately deleted under the approved account-deletion workflow.
- platform text — allow-list: instagram, tiktok, youtube, facebook, x, email. Pinterest is not supported; Facebook occupies its former slot.
- url text — validated HTTPS URL for the selected platform.
- is_enabled boolean — default false.
- sort_order smallint — deterministic icon order.
- created_at, updated_at.

Suggested constraints: unique (user_id, platform); URL validation; no arbitrary platform names.

Security contract:
- Owner can insert/update/delete only rows where user_id = auth.uid().
- Public profile rendering must be through a safe view/RPC: return platform + enabled state for every configured icon so disabled icons remain visible in their original visual style; expose the URL only when enabled.
- Disabled or blank links must never be clickable. Do not apply muted/opacity styling.
- The founder-approved MEEi set for this integration is exactly Instagram, TikTok, YouTube, Facebook, X, and Email, in that order. Facebook replaces Pinterest. Snapchat is not part of this six-platform set. Preserve the Facebook brand mark as the blue lowercase “f” (#1877F2); keep the other five original kit icons unchanged. Do not silently remap or add platforms.

### 2. Public profile ID

Proposed table: public.profile_public_ids

Suggested columns:
- user_id uuid — one active ID per profile.
- public_id text — normalized uppercase ID, unique.
- id_type text — numeric_default or custom.
- status text — active, reserved, or released (release only through an approved policy).
- created_at, updated_at.

Policy requirements:
- Default generated ID: six numeric digits.
- Custom ID: 4–6 alphanumeric characters, normalized consistently.
- Reserve 123456; it must never be assigned to a user.
- Enforce global uniqueness and reserved-ID checks inside one transactional server-side RPC, not with a client-side availability check alone.
- Users may request a change only through the approved change-ID flow and its rate/eligibility rules. Never overwrite an existing user's ID during rollout.
- The table and reservation registry must not permit direct client writes. Public reads should expose only the active public ID.
- Migration/backfill must first detect collisions and existing IDs; stop and report conflicts rather than changing any account.

### 3. Highlights, featured video, and favorite shop

These fields need source references, not client-provided arbitrary media URLs.

Proposed relationships:
- Highlights reference existing owned media/post IDs and store display order.
- Featured video references an existing eligible video/post ID owned by the profile.
- Favorite shop should reference a verified shop/business record if such a source exists; do not create a fake shop identity or trust arbitrary client-submitted ownership claims.

Security contract:
- Verify ownership and media visibility server-side on every write.
- Do not duplicate media bytes or change existing storage paths.
- Removing a highlight/featured reference must not delete its underlying post or media.
- Enforce the confirmed three-item cover limit separately from any highlights limit; do not conflate the two.

### 4. Verification and paid creator entitlements

Do not store an authoritative badge or VIP/SVIP state in a client-editable profile field.

Any future entitlement source must record at minimum:
- subject user ID;
- entitlement type and plan;
- status and validity interval;
- grant/revoke actor and reason;
- approval/payment evidence reference where applicable;
- audit timestamps.

Only trusted server/admin workflows may grant, renew, suspend, expire, or revoke entitlements. Blue Tick additionally requires approved identity verification; payment alone is insufficient. Country Admin scope and India Main Admin/global scope must be enforced server-side. No client may self-approve.

### 5. Creator Center financial records

Creator Center should read from authoritative ledgers, not values calculated or stored by the client.

Separate records are required for:
- Beans/gift earnings ledger;
- live session eligibility/activity aggregates;
- salary calculation and approved salary batches;
- withdrawal requests and payout history.

Creators may read only their own permitted records. They cannot edit balances, targets, salary, approval state, or payout state. Admin changes must be role-scoped and audited. Do not combine subscription revenue with Live Gifts/Beans accounting.

## Rollout sequence after explicit approval

1. Inspect the exact current production schema, constraints, RLS policies, functions, triggers, and existing data for collisions.
2. Finalize the PRODUCT v6 source contract and social platform set; preserve the UI kit as-is unless a separate UI-kit change is approved.
3. Review and approve a migration plan with rollback and backup steps.
4. Apply additive schema changes only; no destructive rename/drop or automatic reassignment of user data.
5. Add RLS and server-side RPC tests before exposing any new client adapter.
6. Implement read adapters first; then owner-scoped writes for ordinary profile fields.
7. Add admin/entitlement/ledger workflows only after authorization tests pass.
8. Run TypeScript checks, unit/integration tests, Android release build, and real-device regression tests before considering PR #40 merge-ready.

## Explicitly not done

- No SQL migration was written to the database or executed.
- No RLS policy, trigger, RPC, table, or bucket was changed.
- No user row, profile ID, media object, social URL, subscription, or financial record was read or modified as part of this proposal.
- No PRODUCT v6 source code or visual styling was changed.
- No TypeScript check, Android build, or APK verification is claimed.
