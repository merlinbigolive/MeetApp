const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const migration = readFileSync(join(root, 'supabase_profile_media_storage_blocking_hardening.sql'), 'utf8');

function policyBody(sql, policyName) {
  const escaped = policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = sql.match(new RegExp('create policy "' + escaped + '"[\\s\\S]*?;','i'));
  assert.ok(match, 'expected policy ' + policyName + ' to exist');
  return match[0];
}

test('private usay-media Storage reads have a restrictive global-block boundary', () => {
  const body = policyBody(migration, 'global_block_usay_media_select');
  assert.match(body, /on storage\.objects\s+as restrictive for select to authenticated/i);
  assert.match(body, /bucket_id\s*<>\s*'usay-media'/i);
  assert.match(body, /owner_profile\.id::text\s*=\s*\(storage\.foldername\(name\)\)\[1\]/i);
  assert.match(body, /owner_profile\.id\s*=\s*auth\.uid\(\)/i);
  assert.match(body, /not public\.is_blocked_for_current_user\(owner_profile\.id\)/i);
});

test('the restrictive policy is scoped to reads and preserves unrelated Storage buckets', () => {
  const body = policyBody(migration, 'global_block_usay_media_select');
  assert.match(body, /for select to authenticated/i);
  assert.doesNotMatch(body, /for insert|for update|for delete/i);
  assert.match(body, /bucket_id\s*<>\s*'usay-media'\s+or exists/i);
});

test('Storage block migration is transactional and safe to re-apply', () => {
  assert.match(migration, /^--[\\s\\S]*?begin;[\\s\\S]*?commit;\\s*$/i);
  assert.match(migration, /drop policy if exists "global_block_usay_media_select"/i);
});
