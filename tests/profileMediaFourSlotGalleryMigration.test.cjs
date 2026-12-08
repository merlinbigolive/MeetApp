const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const baseSql = readFileSync(join(root, 'supabase_media_setup.sql'), 'utf8');
const canonicalSql = readFileSync(join(root, 'supabase_profile_media_four_slot_gallery_migration.sql'), 'utf8');
const duplicateSql = readFileSync(join(root, 'supabase_profile_media_four_slots_migration.sql'), 'utf8');
const runbook = readFileSync(join(root, 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');

test('base profile media schema starts with the approved three-position constraint', () => {
  assert.match(baseSql, /position\s+smallint\s+not null\s+default\s+0\s+check\s*\(position\s+between\s+0\s+and\s+2\)/i);
});

test('canonical legacy-named migration preserves the three-slot limit and refuses unsafe contraction', () => {
  assert.match(canonicalSql, /drop constraint if exists profile_media_position_check/i);
  assert.match(canonicalSql, /add constraint profile_media_position_check\s+check\s*\(position between 0 and 2\)/i);
  assert.match(canonicalSql, /where position > 2/i);
  assert.match(canonicalSql, /raise exception/i);
  assert.match(canonicalSql, /begin;[\s\S]*commit;/i);
  assert.match(canonicalSql, /do NOT apply to production without explicit approval/i);
});

test('migration runbook selects one canonical three-slot migration and forbids applying both variants', () => {
  assert.match(runbook, /supabase_profile_media_four_slot_gallery_migration\.sql[\s\S]*?do not apply both variants/i);
  assert.match(runbook, /supabase_profile_media_four_slots_migration\.sql/i);
  assert.match(runbook, /disposable\/staging/i);
});

test('alternate legacy-named migration is a duplicate variant that also enforces three slots', () => {
  assert.match(duplicateSql, /check\s*\(position between 0 and 2\)/i);
  assert.match(duplicateSql, /where position > 2/i);
  assert.match(runbook, /duplicate variant retained in the repository/i);
});
