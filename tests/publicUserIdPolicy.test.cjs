const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const sql = readFileSync(join(__dirname, '..', 'supabase_meei_public_user_id_setup.sql'), 'utf8');

test('numeric Public User IDs are six digits and permanently reserve 123456', () => {
  assert.match(sql, /public_user_id char\(6\) primary key[\s\S]*?public_user_id ~ '\^\[0-9\]\{6\}\$'[\s\S]*?public_user_id <> '123456'/i);
  assert.match(sql, /p_new_id !~ '\^\[0-9\]\{6\}\$'/i);
  assert.match(sql, /p_new_id = '123456'/i);
  assert.match(sql, /floor\(random\(\) \* 900000\)::integer \+ 100000/i);
});

test('new profiles receive their Public User ID before NOT NULL constraints are checked', () => {
  assert.match(sql, /create or replace function private\.guard_public_user_id_update\(\)[\s\S]*?current_setting\('meei\.allow_public_user_id_write', true\)/i);
  assert.match(sql, /create trigger profiles_assign_public_user_id\s+before insert on public\.profiles/i);
  assert.match(sql, /alter column public_user_id set not null/i);
});

test('all issued and retired IDs remain reserved and cannot be transferred', () => {
  assert.match(sql, /create table if not exists private\.public_user_id_registry[\s\S]*?public_user_id char\(6\) primary key/i);
  assert.doesNotMatch(sql, /on delete cascade/i);
  assert.match(sql, /where r\.public_user_id = p_new_id::char\(6\)[\s\S]*?reserved_owner <> actor_id/i);
  assert.match(sql, /comment on table private\.public_user_id_registry[\s\S]*?Never delete or transfer an ID/i);
});

test('free ID changes are authenticated, serialized, cooldown-limited, and audited', () => {
  assert.match(sql, /actor_id uuid := auth\.uid\(\)/i);
  assert.match(sql, /where p\.id = actor_id\s+for update/i);
  assert.match(sql, /last_free_change_at > now\(\) - interval '6 months'/i);
  assert.match(sql, /change_method, points_deducted\)[\s\S]*?'free_change', 0/i);
  assert.match(sql, /grant execute on function public\.change_public_user_id\(text\) to authenticated/i);
  assert.match(sql, /revoke all on function public\.change_public_user_id\(text\) from public, anon/i);
});

test('clients cannot write the server-owned numeric ID or inspect private registry tables', () => {
  assert.match(sql, /revoke update on table public\.profiles from anon, authenticated/i);
  assert.match(sql, /revoke create on schema private from public, anon, authenticated, service_role/i);
  assert.match(sql, /revoke all on table[\s\S]*?private\.public_user_id_history/i);
  assert.doesNotMatch(sql, /revoke all on all tables in schema private/i);
  assert.match(sql, /alter table private\.public_user_id_registry enable row level security/i);
  assert.match(sql, /alter table private\.public_user_id_accounts enable row level security/i);
  assert.match(sql, /alter table private\.public_user_id_history enable row level security/i);
});

test('direct profile updates cannot bypass the server-owned Public User ID workflow', () => {
  assert.match(sql, /create or replace function private\.guard_public_user_id_update\(\)[\s\S]*?current_setting\('meei\.allow_public_user_id_write', true\)/i);
  assert.match(sql, /create trigger profiles_guard_public_user_id_update\s+before update of public_user_id on public\.profiles/i);
  assert.match(sql, /set_config\('meei\.allow_public_user_id_write', 'on', true\)/i);
});

test('SVIP point spending is intentionally not enabled before the authoritative ledger exists', () => {
  assert.match(sql, /does not enable SVIP billing or point spending/i);
  assert.match(sql, /points_deducted integer not null default 0 check \(points_deducted >= 0\)/i);
  assert.doesNotMatch(sql, /svip_points_balance|wallet_balance|deduct_svip_points/i);
});
