const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('profile media insert policy binds storage owner and kind folders to authenticated owner', () => {
  const sql = readFileSync(join(__dirname, '..', 'supabase_profile_media_owner_path_hardening.sql'), 'utf8');
  assert.match(sql, /drop policy if exists "profile_media_insert_self"/i);
  assert.match(sql, /for insert to authenticated\s+with check\s*\([\s\S]*?user_id\s*=\s*auth\.uid\(\)[\s\S]*?storage\.foldername\(storage_path\)\)\[1\]\s*=\s*auth\.uid\(\)::text[\s\S]*?storage\.foldername\(storage_path\)\)\[2\]\s*=\s*kind/i);
});

test('profile media update policy preserves owner row scope and validates new storage path', () => {
  const sql = readFileSync(join(__dirname, '..', 'supabase_profile_media_owner_path_hardening.sql'), 'utf8');
  assert.match(sql, /drop policy if exists "profile_media_update_self"/i);
  assert.match(sql, /for update to authenticated\s+using\s*\(user_id\s*=\s*auth\.uid\(\)\)\s+with check\s*\([\s\S]*?user_id\s*=\s*auth\.uid\(\)[\s\S]*?storage\.foldername\(storage_path\)\)\[1\]\s*=\s*auth\.uid\(\)::text[\s\S]*?storage\.foldername\(storage_path\)\)\[2\]\s*=\s*kind/i);
  assert.match(sql, /do NOT apply to production without separate explicit owner approval/i);
});
