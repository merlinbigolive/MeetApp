const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_profile_follow_counts_privacy_hardening.sql'), 'utf8');
const order = readFileSync(join(__dirname, '..', 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');

test('profile follow-count RPC requires an authenticated viewer and suppresses symmetric blocks', () => {
  assert.match(migration, /viewer_id\s+uuid\s*:=\s*auth\.uid\(\)/i);
  assert.match(migration, /if\s+viewer_id\s+is\s+null[\s\S]*?Authentication required/i);
  assert.match(migration, /public\.is_blocked_for_current_user\(target_user_id\)/i);
});

test('private profile follow counts require an accepted follow, never a pending request', () => {
  assert.match(migration, /f\.follower_id\s*=\s*viewer_id[\s\S]*?f\.followed_id\s*=\s*p\.id[\s\S]*?f\.status\s*=\s*'accepted'/i);
  assert.match(migration, /count\(\*\)\s+filter\s*\(where\s+f\.follower_id\s*=\s*target_user_id\s+and\s+f\.status\s*=\s*'accepted'\)/i);
  assert.match(migration, /count\(\*\)\s+filter\s*\(where\s+f\.followed_id\s*=\s*target_user_id\s+and\s+f\.status\s*=\s*'accepted'\)/i);
});

test('follow-count RPC execute privilege is limited to authenticated users', () => {
  assert.match(migration, /revoke\s+all\s+on\s+function\s+public\.get_profile_follow_counts\(uuid\)\s+from\s+public,\s*anon/i);
  assert.match(migration, /grant\s+execute\s+on\s+function\s+public\.get_profile_follow_counts\(uuid\)\s+to\s+authenticated/i);
});

test('migration runbook orders privacy hardening after private-follow and global-block foundations', () => {
  const privateFollow = order.indexOf('supabase_private_follow_requests_setup.sql');
  const globalBlock = order.indexOf('supabase_global_account_blocking_setup.sql');
  const countsHardening = order.indexOf('supabase_profile_follow_counts_privacy_hardening.sql');
  assert.ok(privateFollow >= 0 && globalBlock >= 0 && countsHardening >= 0);
  assert.ok(countsHardening > privateFollow);
  assert.ok(countsHardening > globalBlock);
});
