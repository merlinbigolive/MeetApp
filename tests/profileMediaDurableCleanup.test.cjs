const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_profile_media_durable_cleanup.sql'), 'utf8');
const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const worker = readFileSync(join(__dirname, '..', 'supabase/functions/profile-media-cleanup/index.ts'), 'utf8');

test('upload intent RPC is authenticated, owner-bound and server-generates the fixed bucket path', () => {
  assert.match(migration, /auth\.uid\(\)/i);
  assert.match(migration, /create_profile_media_upload_intent/i);
  assert.match(migration, /'usay-media'/i);
  assert.match(migration, /gen_random_uuid\(\)/i);
  assert.match(migration, /revoke all on function public\.create_profile_media_upload_intent\(text,text\) from public, anon/i);
  assert.match(migration, /grant execute on function public\.create_profile_media_upload_intent\(text,text\) to authenticated/i);
});

test('metadata insert and path replacement require a matching pending intent under a row lock', () => {
  assert.match(migration, /select \* into v_intent[\s\S]*?where storage_path = new\.storage_path[\s\S]*?for update/i);
  assert.match(migration, /v_intent\.owner_id <> new\.user_id/i);
  assert.match(migration, /v_intent\.media_kind <> new\.kind/i);
  assert.match(migration, /v_intent\.state <> 'pending'/i);
  assert.match(migration, /state = 'attached'/i);
  assert.match(migration, /before insert or update of storage_path on public\.profile_media/i);
});

test('replacement and deletion enqueue old objects transactionally without exposing the queue', () => {
  assert.match(migration, /after update of storage_path on public\.profile_media/i);
  assert.match(migration, /after delete on public\.profile_media/i);
  assert.match(migration, /on conflict \(bucket_id, storage_path\) do nothing/i);
  assert.match(migration, /alter table meei_private\.profile_media_cleanup_jobs enable row level security/i);
  assert.match(migration, /revoke all on meei_private\.profile_media_upload_intents, meei_private\.profile_media_cleanup_jobs[\s\S]*?from public, anon, authenticated, service_role/i);
});

test('worker claim uses bounded batches, row locks, leases and reference checks', () => {
  assert.match(migration, /for update skip locked/i);
  assert.match(migration, /interval '2 hours'/i);
  assert.match(migration, /interval '5 minutes'/i);
  assert.match(migration, /profile_media_path_is_referenced/i);
  assert.match(migration, /state='pending', next_attempt_at=now\(\)\+interval '1 hour'/i);
  assert.match(migration, /deletion will be retried after references are removed/i);
  assert.match(migration, /v_attempt\s*>=\s*8/i);
  assert.match(migration, /attempt_count < 8/i);
  assert.match(migration, /Worker lease expired after retry limit/i);
  assert.match(worker, /x-meei-worker-secret/i);
  assert.match(worker, /from\(BUCKET\)\.remove\(\[path\]\)/i);
  assert.match(worker, /validPath\(/i);
});

test('client obtains the server intent before uploading and validates the returned owner/kind path', () => {
  const rpcAt = app.indexOf("rpc('create_profile_media_upload_intent'");
  const uploadAt = app.indexOf('await uploadMediaObject(client, a.uri, storagePath, mimeType, accessToken);', rpcAt);
  assert.notEqual(rpcAt, -1);
  assert.ok(uploadAt > rpcAt);
  assert.match(app.slice(rpcAt, uploadAt), /startsWith\(expectedPrefix\)/);
  assert.doesNotMatch(app, /const extension = mimeType\.split/);
});
