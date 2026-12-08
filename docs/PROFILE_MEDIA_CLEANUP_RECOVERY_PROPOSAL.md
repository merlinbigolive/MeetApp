# MEEi Profile Media Cleanup Recovery — Proposal Only

Status: design proposal; not implemented.
Scope: Profile media in the private `usay-media` bucket only.
Safety: no SQL has been applied to Supabase, no Edge Function has been deployed, and no Storage objects have been changed.

## Problem

The Profile media client currently uploads a replacement, saves the new `profile_media` metadata row, and then attempts to remove the previous Storage object. If that cleanup fails, the profile points to the new media but the old object can remain orphaned. The same can happen when a user removes a media row but the client loses its session before Storage cleanup. Client-side retry is not durable because the app may close, the account may switch, or the device may go offline.

## Recommended architecture

Use a private database outbox plus a server-side worker. The client must never receive a cleanup-job write permission or Storage service-role capability.

1. **Transactional enqueue**
   - Add a private `private.profile_media_cleanup_jobs` table.
   - An AFTER UPDATE trigger on `public.profile_media` enqueues the OLD `storage_path` when the path changes.
   - An AFTER DELETE trigger enqueues the OLD `storage_path`.
   - Enqueue happens in the same database transaction as the metadata change. A rolled-back metadata change therefore cannot leave a cleanup job.
   - Use a unique idempotency key derived from the bucket and path, and `ON CONFLICT DO NOTHING`, so duplicate events do not create duplicate work.
   - Never enqueue a path that is still referenced by any `profile_media` row.

2. **Private queue permissions**
   - Enable RLS and deny all direct access to `anon` and `authenticated`.
   - Revoke table, sequence, and function privileges from `PUBLIC`, `anon`, and `authenticated`.
   - Only the trusted server worker role may claim or update jobs.
   - Keep the bucket name fixed to `usay-media`; do not accept arbitrary bucket names from clients.

3. **Worker behavior**
   - A Supabase Edge Function or equivalent trusted worker claims a small batch using a database function with row locking (`FOR UPDATE SKIP LOCKED`).
   - Validate the path structure before touching Storage: first segment must be a valid owner UUID; second segment must be exactly `avatar`, `cover`, or `post`; path must be non-empty and contain no traversal or malformed segments.
   - Re-check that no `profile_media` row references the path immediately before deletion. If referenced, mark the job as safely skipped/cancelled rather than deleting it.
   - Delete only from the fixed private `usay-media` bucket using the server-side Storage API.
   - Treat already-missing objects as successfully cleaned, making retries idempotent.
   - Mark successful jobs complete. On transient failures, increment attempts and schedule exponential backoff with jitter. After a bounded retry count, move the job to a dead-letter state for operator review; never silently discard it.
   - Log job ID, outcome, attempt count, and a redacted path identifier. Do not log signed URLs, access tokens, or user media contents.

4. **Operational safeguards**
   - Batch size and invocation frequency must be bounded to avoid unexpected Supabase usage.
   - Add monitoring for oldest pending job, repeated failures, dead-letter count, and worker invocation errors.
   - Provide a manual admin-only retry path with audit logging.
   - Keep completed job records only for a bounded audit-retention period, subject to the app's retention policy.
   - Worker must be idempotent and safe under duplicate or concurrent invocation.

## Required regression tests before implementation

- Replacing a media path enqueues the old path in the same transaction.
- Deleting a media row enqueues its path.
- A transaction rollback leaves no committed cleanup job.
- Duplicate update/delete events create one idempotent job.
- A path still referenced by another metadata row is never deleted.
- Invalid owner/path/kind and unexpected bucket inputs are rejected.
- Anonymous and authenticated clients cannot read, insert, update, or delete jobs or invoke privileged worker functions.
- Worker retry/backoff and dead-letter behavior are deterministic under test.
- Concurrent workers cannot process the same job simultaneously.
- A failed Storage delete remains retryable; a missing object is treated as complete.
- Existing profile-media owner-path, private-follow visibility, block, and account-switch protections continue to pass.

## Signed URL limitation

The app currently issues 60-minute signed URLs for profile media. Removing an object from Storage does not provide a reliable immediate revocation mechanism for signed URLs already issued. This proposal does not shorten the TTL or claim immediate revocation. Changing URL lifetime requires a separate playback/UX review and explicit product approval.

## Rollout plan (requires separate approval)

1. Review this proposal and confirm queue retention, retry ceiling, worker schedule, and operator alerting.
2. Implement the migration and database tests on a disposable/local or staging database only.
3. Implement and test the worker with a non-production Storage bucket.
4. Run security review and the complete Profile CI suite.
5. Obtain explicit approval before applying any migration or deploying any worker to production.

## Explicit non-actions

- No migration was applied.
- No production database, RLS policy, bucket, Storage object, Edge Function, or schedule was changed.
- No signed URL lifetime was changed.
- No Profile UI or visual design was changed.
