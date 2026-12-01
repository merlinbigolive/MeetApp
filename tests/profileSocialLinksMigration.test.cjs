const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_meei_profile_social_links_setup.sql'), 'utf8');
const hardening = readFileSync(join(__dirname, '..', 'supabase_profile_access_privilege_hardening.sql'), 'utf8');
const order = readFileSync(join(__dirname, '..', 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');

test('profile social links migration adds only optional public URL fields', () => {
  for (const field of ['facebook_url', 'instagram_url', 'snapchat_url', 'youtube_url', 'x_url']) {
    assert.match(migration, new RegExp('add column if not exists ' + field + ' text', 'i'));
    assert.match(migration, new RegExp(field + ' is null or .*char_length\\(' + field + '\\) <= 2048', 'i'));
    assert.match(migration, new RegExp(field + '.*https\\?://', 'i'));
  }
});

test('social links remain owner-editable only through existing profile RLS', () => {
  assert.match(migration, /existing owner-scoped profiles UPDATE policy/i);
  assert.match(migration, /grant update \\(facebook_url, instagram_url, snapchat_url, youtube_url, x_url\\)[\\s\\S]*to authenticated/i);
  assert.match(hardening, /grant_profile_social_links/);
  assert.match(hardening, /facebook_url, instagram_url, snapchat_url, youtube_url, x_url/);
  assert.match(order, /Public profile social links/);
  assert.match(order, /Do not apply it to production without explicit owner approval/i);
});
