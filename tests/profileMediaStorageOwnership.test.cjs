const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const mediaSetup = readFileSync(join(root, 'supabase_media_setup.sql'), 'utf8');
const ownerPathMigration = readFileSync(join(root, 'supabase_profile_media_owner_path_hardening.sql'), 'utf8');

function storagePolicy(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = mediaSetup.match(new RegExp('create policy "' + escaped + '"[\\s\\S]*?;', 'i'));
  assert.ok(match, 'expected Storage policy ' + name + ' to exist');
  return match[0];
}

test('profile media Storage uploads are restricted to the authenticated owner folder', () => {
  const body = storagePolicy('usay_media_upload_own');
  assert.match(body, /on storage\\.objects\\s+for insert to authenticated/i);
  assert.match(body, /bucket_id\\s*=\\s*'usay-media'/i);
  assert.match(body, /storage\\.foldername\\(name\\)\\)\\[1\\]\\s*=\\s*auth\\.uid\\(\\)::text/i);
});

test('profile media Storage updates and deletes remain restricted to the authenticated owner folder', () => {
  const update = storagePolicy('usay_media_update_own');
  assert.match(update, /for update to authenticated/i);
  assert.match(update, /using\\s*\\([\\s\\S]*?bucket_id\\s*=\\s*'usay-media'[\\s\\S]*?storage\\.foldername\\(name\\)\\)\\[1\\]\\s*=\\s*auth\\.uid\\(\\)::text/i);
  assert.match(update, /with check\\s*\\([\\s\\S]*?bucket_id\\s*=\\s*'usay-media'[\\s\\S]*?storage\\.foldername\\(name\\)\\)\\[1\\]\\s*=\\s*auth\\.uid\\(\\)::text/i);

  const remove = storagePolicy('usay_media_delete_own');
  assert.match(remove, /for delete to authenticated/i);
  assert.match(remove, /using\\s*\\([\\s\\S]*?bucket_id\\s*=\\s*'usay-media'[\\s\\S]*?storage\\.foldername\\(name\\)\\)\\[1\\]\\s*=\\s*auth\\.uid\\(\\)::text/i);
});

test('profile media metadata insert/update paths must match both owner and media kind folders', () => {
  assert.match(ownerPathMigration, /create policy "profile_media_insert_self"[\\s\\S]*?for insert to authenticated[\\s\\S]*?user_id\\s*=\\s*auth\\.uid\\(\\)[\\s\\S]*?storage\\.foldername\\(storage_path\\)\\)\\[1\\]\\s*=\\s*auth\\.uid\\(\\)::text[\\s\\S]*?storage\\.foldername\\(storage_path\\)\\)\\[2\\]\\s*=\\s*kind/i);
  assert.match(ownerPathMigration, /create policy "profile_media_update_self"[\\s\\S]*?for update to authenticated[\\s\\S]*?using\\s*\\(user_id\\s*=\\s*auth\\.uid\\(\\)\\)[\\s\\S]*?with check[\\s\\S]*?user_id\\s*=\\s*auth\\.uid\\(\\)[\\s\\S]*?storage\\.foldername\\(storage_path\\)\\)\\[1\\]\\s*=\\s*auth\\.uid\\(\\)::text[\\s\\S]*?storage\\.foldername\\(storage_path\\)\\)\\[2\\]\\s*=\\s*kind/i);
});
