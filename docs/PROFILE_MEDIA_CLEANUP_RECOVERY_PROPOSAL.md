# MEEi Profile Media Cleanup Recovery — Proposal Only

Status: implementation committed to repository only; not deployed. See docs/PROFILE_MEDIA_CLEANUP_RECOVERY_IMPLEMENTATION.md for the implementation and deployment boundary.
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

## Additional recovery requirement: uploads never attached to metadata

The cleanup outbox triggers above only see paths that were previously present in `public.profile_media`. They cannot discover a newly uploaded Storage object when the app crashes, loses its session, or fails before inserting/updating the metadata row. The current client-side `finally` cleanup is best-effort only and is not a durable recovery mechanism.

### Proposed upload-intent lifecycle

1. **Create intent before Storage upload**
   - Before uploading bytes, the authenticated client calls a narrowly scoped server RPC to create an intent for the current `auth.uid()` and one allowed kind (`avatar`, `cover`, `post`).
   - The RPC validates the caller, kind, extension/MIME allowlist, and upload constraints; it generates and returns a unique canonical path under that user's folder. Do not accept an arbitrary owner ID, bucket, or unrestricted path from the client.
   - Store the intent in a private `private.profile_media_upload_intents` table with a unique path, owner ID, kind, state, creation time, and audit timestamps. No direct table privileges for `anon` or `authenticated`.
   - The client uploads only to the exact returned path using the existing private bucket and owner-folder Storage policy. If intent creation fails, no Storage upload is attempted.

2. **Attach intent atomically with metadata**
   - A database trigger on `public.profile_media` INSERT or storage-path-changing UPDATE locks the matching intent row and validates exact owner, kind, path, and state.
   - The trigger changes the intent from `pending` to `attached` in the same transaction as the metadata write. A failed/rolled-back metadata write must not leave a committed attached state.
   - The client must not be able to mark an intent attached directly. The metadata trigger is the authority.
   - Existing already-attached media rows are not retroactively required to have an intent. The migration must define a safe compatibility boundary for old clients and staged rollout before enforcing intent-backed writes for new uploads.

3. **Race-safe stale-intent cleanup**
   - The worker considers only `pending` intents older than a documented grace period. The grace period must exceed the maximum supported upload/metadata-attach window and be configurable through reviewed server configuration, not client input.
   - Worker claim and metadata attachment must serialize on the same intent row lock. Claiming an expired pending intent atomically changes it to a non-attachable `deleting` state with a lease/claim token. The metadata trigger must reject attachment once the intent is `deleting` or terminal.
   - If metadata attachment obtains the row lock first, the worker sees `attached` and must not delete. If the worker claims first, metadata attachment is rejected and the client must not publish the media; the worker can safely finish cleanup. This prevents a worker from deleting an object concurrently being attached.
   - Before Storage deletion, the worker independently rechecks that no `profile_media` row references the path. If a reference exists, it must stop, record an integrity alert, and never delete that object.
   - The worker deletes only from fixed bucket `usay-media`, using the exact owner/kind/path stored in the validated intent. Missing objects are success; transient failures retry with bounded backoff. A stale `deleting` lease is recoverable after worker interruption, with the next worker rechecking metadata before retrying.
   - Keep intent records through bounded audit retention; do not delete the record immediately after object cleanup. Record terminal outcome and redacted path identifier.

4. **Failure and account-switch behavior**
   - Crash after intent creation but before upload: the stale intent eventually expires; deleting a nonexistent object is idempotent.
   - Crash after upload but before metadata write: the pending intent remains and the worker removes the unattached object after the grace period.
   - Metadata commit succeeds but client loses the response: the trigger has already marked the intent attached; the worker cannot mistake it for an orphan.
   - Account switch during upload: the intent remains bound to the original authenticated owner and exact path. A new account cannot attach it. The worker handles stale unattached objects without relying on the old client session.
   - Metadata update/delete cleanup jobs and upload-intent cleanup must share the same path-reference safety rule. A path referenced by any metadata row is never deleted.

### Additional regression tests required

- Intent RPC rejects anonymous callers, mismatched owner IDs, invalid kinds, invalid extensions/MIME, malformed paths, and arbitrary bucket names.
- Intent creation occurs before Storage upload; no upload is attempted when intent creation fails.
- Crash after intent creation but before upload is eventually cleaned idempotently.
- Crash after successful upload but before metadata write is eventually cleaned.
- Successful metadata insert/update atomically marks the matching intent attached.
- Metadata transaction rollback does not commit the attached state.
- Client cannot directly create, read, attach, alter, or delete intent rows or call privileged worker operations.
- Concurrent metadata attachment and worker claim serialize correctly: exactly one outcome wins, and a referenced object is never deleted.
- Account switch cannot attach an old account's intent under the new account.
- Worker interruption during `deleting`, lease expiry, retry, duplicate invocation, missing object, and dead-letter handling are deterministic.
- Existing metadata cleanup jobs and new intent cleanup cannot race to delete an object that remains referenced.
- Legacy rows and staged client rollout remain compatible without opening a path-forgery or cross-owner write path.

This upload-intent mechanism is a required design component, not an implementation authorization. It remains proposal-only until separately reviewed and explicitly approved.

