const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const followSql = readFileSync(join(root, 'supabase_private_follow_requests_setup.sql'), 'utf8');
const blockSql = readFileSync(join(root, 'supabase_global_account_blocking_setup.sql'), 'utf8');
const socialSql = readFileSync(join(root, 'supabase_profile_social_links_migration.sql'), 'utf8');
const grantsSql = readFileSync(join(root, 'supabase_profile_access_privilege_hardening.sql'), 'utf8');

function policyBody(sql, policyName) {
  const escaped = policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = sql.match(new RegExp('create policy "' + escaped + '"[\\s\\S]*?;','i'));
  assert.ok(match, 'expected policy ' + policyName + ' to exist');
  return match[0];
}

test('private profiles are readable only by their owner, public viewers, or accepted followers', () => {
  const body = policyBody(followSql, 'profiles_read_visible');
  assert.match(body, /id\s*=\s*auth\.uid\(\)/i);
  assert.match(body, /is_private\s*=\s*false/i);
  assert.match(body, /f\.follower_id\s*=\s*auth\.uid\(\)/i);
  assert.match(body, /f\.followed_id\s*=\s*profiles\.id/i);
  assert.match(body, /f\.status\s*=\s*'accepted'/i);
  assert.doesNotMatch(body, /status\s*=\s*'pending'/i);
});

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

test('social-link migration adds optional bounded fields and grants updates only on those columns', () => {
  for (const column of ['facebook_url','instagram_url','snapchat_url','youtube_url','tiktok_url','x_url','twitch_url']) {
    assert.match(socialSql, new RegExp('add column if not exists ' + column + ' text', 'i'));
    assert.match(socialSql, new RegExp(column + '_length_check', 'i'));
  }
  assert.match(socialSql, /grant update \(facebook_url, instagram_url, snapchat_url, youtube_url, tiktok_url, x_url, twitch_url\)\s+on table public\.profiles to authenticated/i);
  assert.doesNotMatch(socialSql, /grant update on table public\.profiles to authenticated/i);
  assert.match(grantsSql, /grant select on table public\.profiles to authenticated/i);
});
