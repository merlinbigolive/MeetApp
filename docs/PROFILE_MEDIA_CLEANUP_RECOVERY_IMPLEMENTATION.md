# MEEi Profile Media Cleanup Recovery — Implementation

Status: implemented in repository only; not deployed.
Scope: private `usay-media` profile media. Production Supabase and Storage remain unchanged.

## Lifecycle
- The authenticated client first calls `create_profile_media_upload_intent(kind, mime)`. The database derives the owner from `auth.uid()`, fixes the bucket to `usay-media`, allowlists MIME types, and generates a UUID-based path.
- The client uploads only to that returned owner/kind path. New `profile_media` inserts and storage-path replacements must attach a matching pending intent. The trigger locks the intent row and marks it attached in the same transaction as metadata persistence.
- An AFTER UPDATE path-change or AFTER DELETE trigger queues the old path transactionally. The queue and intent tables are in the dedicated non-exposed `meei_private` schema, have RLS enabled, and have no direct client grants.
- The Edge Function claims bounded batches with `FOR UPDATE SKIP LOCKED`, leases work, rechecks references, deletes only from the fixed bucket, and records completion or bounded exponential retry/dead-letter state.
- Unattached intents older than two hours are eligible for orphan cleanup. A claim changes the intent to non-attachable `deleting`; attachment and cleanup serialize on the same row lock.
- A referenced object is never deleted. The worker fails closed if the reference check errors.

## Deployment boundary
1. This migration and Edge Function are repository artifacts only. They have NOT been applied or deployed.
2. Deploy the SQL migration to a disposable/staging project first, then run the database security and concurrency tests.
3. Deploy `profile-media-cleanup` with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a strong `MEEI_MEDIA_WORKER_SECRET`. Keep the service-role key server-only.
4. Configure a bounded external scheduler to POST to the function with `x-meei-worker-secret`. No schedule is created by this repository change.
5. Obtain separate explicit approval before applying SQL, deploying the worker, adding a schedule, or changing production Storage.
6. Existing installed app builds without the new RPC cannot create new profile-media rows after the migration is applied; stage the app and migration together.

The worker endpoint uses `verify_jwt = false` because it authenticates with its dedicated high-entropy secret. Do not expose that secret to clients. The function independently uses the service-role key only in its server environment.

## Non-actions
- No production schema, RLS, Storage bucket/object, Edge Function, schedule, signed URL TTL, or UI design was changed.
- The 50 MB upload limit and existing media UI remain unchanged.
