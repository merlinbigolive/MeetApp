const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_meei_profile_social_links_setup.sql'), 'utf8');
const hardening = readFileSync(join(__dirname, '..', 'supabase_profile_access_privilege_hardening.sql'), 'utf8');
const order = readFileSync(join(__dirname, '..', 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');

test('profile social links migration adds only optional public URL fields', () => {
  for (const field of ['facebook_url', 'instagram_url', 'snapchat_url', 'youtube_url', 'x_url']) {
    assert.ok(migration.includes('add column if not exists ' + field + ' text'));
    assert.ok(migration.includes(field + ' is null or (char_length(' + field + ') <= 2048'));
    assert.ok(migration.includes(field + " ~* '^https?://"));
  }
});

test('social links remain owner-editable only through existing profile RLS', () => {
  assert.match(migration, /existing owner-scoped profiles UPDATE policy/i);
  assert.ok(migration.includes('grant update (facebook_url, instagram_url, snapchat_url, youtube_url, x_url)'));
  assert.ok(migration.includes('to authenticated'));
  assert.match(hardening, /grant_profile_social_links/);
  assert.match(hardening, /facebook_url, instagram_url, snapchat_url, youtube_url, x_url/);
  assert.match(order, /Public profile social links/);
  assert.match(order, /Do not apply it to production without explicit owner approval/i);
});
