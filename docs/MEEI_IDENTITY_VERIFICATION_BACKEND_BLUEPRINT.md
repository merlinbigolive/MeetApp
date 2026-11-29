# MEEi identity verification backend — implementation blueprint

This is a design artifact only. No identity documents are collected, no KYC status is changed, and no live Supabase resources are modified by this document.

## Actors and authorization

- `main_admin`: global review authority across all countries.
- `country_admin`: review authority only for the single or explicitly assigned ISO country codes in the server-side assignment table.
- `verification_reviewer`: optional least-privilege reviewer role; only assigned cases and no ability to grant admin roles.
- `user`: may submit, view their own request status, and withdraw a pending request.

Do not infer admin authority from profile metadata, email domain, client state, app role labels, or a user-editable `profiles` field. Store role assignments in a protected server-managed table. Main Admin grants/revokes country-admin assignments. Enforce every action in a private-schema database function or trusted Edge Function using the authenticated actor ID and server-side role lookup.

## Request lifecycle

1. User sees a clear consent notice describing purpose, accepted proof types, review process, retention, deletion and appeal contact.
2. User uploads proof to a private, non-public Storage bucket using a short-lived, server-authorized upload path.
3. Server creates a verification request linked to the authenticated user and a normalized country code; client cannot set status, reviewer, decision, or verified badge.
4. Authorized reviewer sees only cases in their assigned country (or all countries for Main Admin). Document access uses short-lived signed URLs and is audited.
5. Reviewer records approve/reject plus a required reason code and optional user-safe explanation. The server checks country scope again at decision time.
6. On approval, server updates the authoritative verification state and emits a minimal public profile badge state. Public clients never receive document paths or identity fields.
7. User can appeal/re-submit under a documented policy. Document deletion follows the approved retention schedule.

## Minimum data model (private schema)

- `verification_admin_assignments`: user_id, role, country_code (null only for main_admin), granted_by, created_at, revoked_at.
- `identity_verification_requests`: request_id, user_id, country_code, status, submitted_at, decided_at, decided_by, decision_reason_code, safe_user_message, policy_version.
- `identity_verification_documents`: document_id, request_id, private_storage_object_key, document_type, uploaded_at, deletion_due_at, deleted_at.
- `identity_verification_audit`: append-only event_id, request_id, actor_id, action, country_scope, timestamp, reason_code, metadata_redacted. Never store document bytes, full ID numbers, or raw signed URLs in audit metadata.

Use foreign keys, unique/partial indexes for one pending request per user, strict status transitions, and append-only audit permissions. Exact schema must be reconciled with the existing Supabase migration history before writing executable SQL.

## Storage and privacy controls

- Private bucket only; no public read policy.
- No direct client SELECT on document metadata or admin assignments.
- Upload and review authorization via server-side functions; validate file size, MIME type and file signature, and malware-scan where supported.
- Short-lived signed URLs; never log them.
- Encrypt in transit and rely on provider encryption at rest; document any additional encryption/key-management requirement before launch.
- Do not collect Aadhaar by default. Offer only legally appropriate, minimally necessary proof types and obtain explicit consent. Do not retain more than required.
- Define retention/deletion and grievance/appeal policy with legal review before enabling KYC.

## Required tests before enabling

- Country admin cannot list, open, or decide another country's request.
- Main Admin can review all countries.
- Revoked admin loses access immediately.
- User cannot set their own verification status or read another user's request/documents.
- Public profile exposes only approved badge state.
- Audit rows cannot be updated/deleted by reviewers or users.
- Rejected/withdrawn/expired requests follow explicit state transitions.
- Signed document URLs expire and are never publicly cacheable.

## Current repository findings and implementation gate

The repository already contains a **legacy global admin check** for post-report moderation: `supabase_post_reports_admin_queue_setup.sql` reads the server-managed JWT `app_metadata ->> 'meei_role'` claim (the actual claim key is `meei_role`) and treats the value `admin` as global report-review authority. Its header says that claim must be assigned or removed only by a trusted server using the Supabase service-role Admin API; clients must never set it. This is not a country-aware role system and does not establish who the canonical MEEi Main Admin is.

No repository evidence identifies the canonical owner's Supabase Auth user UUID or documents a secure first-Main-Admin bootstrap procedure. Do not guess an email, infer the owner from a GitHub account, promote the first registered user, or automatically equate every legacy `meei_role=admin` account with the new `main_admin` role.

Before executable KYC migrations or admin screens:

1. The founder must identify/confirm the canonical Main Admin Supabase Auth user UUID through a trusted account-management process.
2. Define a one-time, server-only bootstrap that grants that exact UUID the global `main_admin` assignment; no mobile client or user-editable metadata may invoke it.
3. Reconcile the legacy global `meei_role=admin` claim with the new protected role-assignment model. Preserve existing post-report behavior deliberately; do not silently widen or narrow access.
4. Enforce country scope from protected server-side assignments on every queue, document, and decision operation. Country Admin must never inherit global access from a client-supplied country field.
5. Account for JWT claim staleness on role revocation. Sensitive review/document actions must check current server-side assignments, not rely solely on an old access token claim.

Until these prerequisites are confirmed, keep KYC migrations, role-management UI, identity-document upload, and Blue Tick activation unimplemented. No live database migration or KYC activation is authorized by this blueprint.
