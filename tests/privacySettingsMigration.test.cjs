const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const sql = readFileSync(join(__dirname, '..', 'supabase_meei_privacy_settings_setup.sql'), 'utf8');

const settings = [
  'hide_location',
  'hide_online_status',
  'hide_device_model',
  'hide_recent_active_time',
  'hide_realmatch',
  'hide_testing_gameplay',
  'hide_stream_time',
  'do_not_disturb_strangers',
  'collapse_stranger_messages',
  'reject_stranger_pk',
  'allow_live_recording',
  'close_profile_screenshots',
];

test('privacy settings are account-scoped with safe false defaults and cascade on account deletion', () => {
  assert.match(sql, /create table if not exists public\.user_privacy_settings/i);
  assert.match(sql, /user_id uuid primary key references auth\.users\(id\) on delete cascade/i);
  for (const key of settings) {
    assert.match(sql, new RegExp(key + ' boolean not null default false', 'i'), key + ' must default to false');
  }
});

test('privacy settings table denies direct client access and keeps RLS enabled', () => {
  assert.match(sql, /alter table public\.user_privacy_settings enable row level security/i);
  assert.match(sql, /revoke all privileges on table public\.user_privacy_settings from anon, authenticated/i);
  assert.match(sql, /grant all privileges on table public\.user_privacy_settings to service_role/i);
});

test('privacy RPCs derive ownership from auth.uid and do not accept a caller-supplied user id', () => {
  assert.match(sql, /function public\.get_my_privacy_settings\(\)/i);
  assert.match(sql, /function public\.update_my_privacy_settings\(p_settings jsonb\)/i);
  assert.equal((sql.match(/auth\.uid\(\)/gi) || []).length, 2);
  assert.doesNotMatch(sql, /p_user_id\s+uuid/i);
  assert.match(sql, /revoke all on function public\.get_my_privacy_settings\(\) from public, anon/i);
  assert.match(sql, /revoke all on function public\.update_my_privacy_settings\(jsonb\) from public, anon/i);
  assert.match(sql, /grant execute on function public\.get_my_privacy_settings\(\) to authenticated/i);
  assert.match(sql, /grant execute on function public\.update_my_privacy_settings\(jsonb\) to authenticated/i);
});

test('privacy update RPC rejects unknown keys and non-boolean values before writing', () => {
  assert.match(sql, /jsonb_typeof\(p_settings\) <> 'object'/i);
  assert.match(sql, /Unsupported privacy setting/i);
  assert.match(sql, /jsonb_typeof\(p_settings -> setting_key\) <> 'boolean'/i);
  for (const key of settings) {
    assert.match(sql, new RegExp("'" + key + "'", 'i'), key + ' must be explicitly allowlisted');
  }
});

test('privacy update RPC is partial-patch safe and returns only the caller settings', () => {
  assert.match(sql, /where user_id = actor/i);
  assert.match(sql, /on conflict \(user_id\) do nothing/i);
  assert.match(sql, /return to_jsonb\(settings_row\) - 'user_id' - 'updated_at'/i);
  assert.match(sql, /updated_at = now\(\)/i);
});
