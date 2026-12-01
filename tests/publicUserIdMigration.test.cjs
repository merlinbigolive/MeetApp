const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_public_user_id_initial_assignment.sql'), 'utf8');
const runbook = readFileSync(join(__dirname, '..', 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');
const identityPolicy = readFileSync(join(__dirname, '..', 'docs', 'MEEI_ACCOUNT_IDENTITY_POLICY.md'), 'utf8');

test('Public User ID migration reserves six-digit originals and excludes the reserved value', () => {
  assert.match(migration, /100000 \+ floor\(random\(\) \* 900000\)/);
  assert.match(migration, /public_user_id <> '123456'/);
  assert.match(migration, /original_public_user_id ~ '\^\[0-9\]\{6\}\$'/);
  assert.match(migration, /create table if not exists private\.public_user_id_reservations \(\s*public_user_id text primary key/i);
  assert.match(migration, /profiles_public_user_id_unique/);
});

test('Current Public User ID product policy uses six-digit originals and optional 4–6 character custom IDs', () => {\n  assert.match(identityPolicy, /unique six-digit numeric Public User ID/i);\n  assert.match(identityPolicy, /123456.*permanently reserved/i);\n  assert.match(identityPolicy, /custom Public User ID containing 4–6 alphanumeric characters/i);\n  assert.doesNotMatch(identityPolicy, /seven-digit numeric User ID/i);\n});\n\ntest('Public User ID reservation registry is private and not directly accessible to clients', () => {
  assert.match(migration, /create table if not exists private\.public_user_id_reservations/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table private\.public_user_id_reservations from public, anon, authenticated/i);
  assert.match(migration, /security definer[\s\S]*set search_path = pg_catalog, public, private/i);
});

test('Public User ID columns are protected from direct client-side mutation', () => {
  assert.match(migration, /before update of public_user_id, original_public_user_id on public\.profiles/i);
  assert.match(migration, /Public User ID changes must use the approved secure server-side workflow/);
  assert.match(runbook, /custom-ID changes, six-month free-change eligibility, SVIP points, Premium annual entitlement/i);
  assert.match(runbook, /requires explicit owner approval/i);
});
