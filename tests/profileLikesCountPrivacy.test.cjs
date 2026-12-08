const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const migration = readFileSync(join(root, 'supabase_profile_likes_count_privacy_hardening.sql'), 'utf8');
const order = readFileSync(join(root, 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');

function countQuery(sql) {
  const match = sql.match(/return\s*\(([\s\S]*?)\);\s*end;/i);
  assert.ok(match, 'expected the RPC to return a scoped aggregate query');
  return match[1];
}

test('likes-count RPC requires authentication and suppresses symmetric blocks', () => {
  assert.match(migration, /viewer_id\s+uuid\s*:=\s*auth\.uid\(\)/i);
  assert.match(migration, /if\s+viewer_id\s+is\s+null[\s\S]*?Authentication required/i);
  assert.match(migration, /public\.is_blocked_for_current_user\(target_user_id\)/i);
});

test('likes aggregate is scoped to the target profile and only viewer-visible posts', () => {
  const query = countQuery(migration);
  assert.match(query, /join\s+public\.posts\s+p\s+on\s+p\.id\s*=\s*pl\.post_id/i);
  assert.match(query, /p\.user_id\s*=\s*target_user_id/i);
  assert.match(query, /p\.user_id\s*=\s*viewer_id/i);
  assert.match(query, /p\.visibility\s*=\s*'public'[\s\S]*?owner_profile\.is_private\s*=\s*false/i);
  assert.match(query, /p\.visibility\s*=\s*'followers'[\s\S]*?f\.follower_id\s*=\s*viewer_id[\s\S]*?f\.followed_id\s*=\s*p\.user_id[\s\S]*?f\.status\s*=\s*'accepted'/i);
  assert.doesNotMatch(query, /p\.visibility\s*=\s*'private'\s+or/i);
});

test('likes-count RPC execute privilege is limited to authenticated users', () => {
  assert.match(migration, /revoke\s+all\s+on\s+function\s+public\.get_profile_likes_count\(uuid\)\s+from\s+public,\s*anon/i);
  assert.match(migration, /grant\s+execute\s+on\s+function\s+public\.get_profile_likes_count\(uuid\)\s+to\s+authenticated/i);
});

test('migration runbook requires private-follow and global-block foundations before likes-count hardening', () => {
  const privateFollow = order.indexOf('supabase_private_follow_requests_setup.sql');
  const globalBlock = order.indexOf('supabase_global_account_blocking_setup.sql');
  const likesHardening = order.indexOf('supabase_profile_likes_count_privacy_hardening.sql');
  assert.ok(privateFollow >= 0 && globalBlock >= 0 && likesHardening >= 0);
  assert.ok(likesHardening > privateFollow);
  assert.ok(likesHardening > globalBlock);
});
