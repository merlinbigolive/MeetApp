const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const followSql = readFileSync(join(root, 'supabase_private_follow_requests_setup.sql'), 'utf8');
const blockSql = readFileSync(join(root, 'supabase_global_account_blocking_setup.sql'), 'utf8');

function policyBody(sql, policyName) {
  const escaped = policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = sql.match(new RegExp('create policy "' + escaped + '"[\\s\\S]*?;','i'));
  assert.ok(match, 'expected policy ' + policyName + ' to exist');
  return match[0];
}

test('private profile_media rows are visible only to owner, public profile viewers, or accepted followers', () => {
  const body = policyBody(followSql, 'profile_media_read_visible');
  assert.match(body, /user_id\s*=\s*auth\.uid\(\)/i);
  assert.match(body, /p\.is_private\s*=\s*false/i);
  assert.match(body, /f\.follower_id\s*=\s*auth\.uid\(\)/i);
  assert.match(body, /f\.followed_id\s*=\s*profile_media\.user_id/i);
  assert.match(body, /f\.status\s*=\s*'accepted'/i);
});

test('private profile Storage objects require an accepted follow, not merely a pending request', () => {
  const body = policyBody(followSql, 'usay_media_read_visible');
  assert.match(body, /bucket_id\s*=\s*'usay-media'/i);
  assert.match(body, /pm\.storage_path\s*=\s*name/i);
  assert.match(body, /p\.is_private\s*=\s*false/i);
  assert.match(body, /f\.follower_id\s*=\s*auth\.uid\(\)/i);
  assert.match(body, /f\.followed_id\s*=\s*pm\.user_id/i);
  assert.match(body, /f\.status\s*=\s*'accepted'/i);
});

test('global block migration applies a restrictive profile-media read boundary', () => {
  const body = policyBody(blockSql, 'global_block_profile_media_select');
  assert.match(body, /as restrictive for select to authenticated/i);
  assert.match(body, /user_id\s*=\s*auth\.uid\(\)\s+or\s+not public\.is_blocked_for_current_user\(user_id\)/i);
});
