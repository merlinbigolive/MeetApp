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

## Current repository gap

Repository search did not find an established server-side country-admin / Main Admin RBAC system. Do not build a parallel or client-trusted role model. Before executable KYC migrations and admin screens, identify the canonical Main Admin identity and the secure mechanism for bootstrapping the first Main Admin. No live database migration or KYC activation is authorized by this blueprint.
