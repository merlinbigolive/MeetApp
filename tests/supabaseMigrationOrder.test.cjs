const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const runbook = readFileSync(join(__dirname, '..', 'docs', 'SUPABASE_MIGRATION_ORDER.md'), 'utf8');

function assertOrdered(source, files, label) {
  let previousIndex = -1;
  for (const file of files) {
    const occurrence = source.indexOf(file);
    assert.ok(occurrence > previousIndex, label + ': ' + file + ' must appear in the documented order');
    previousIndex = occurrence;
  }
}

test('follow/block hardening runbook preserves the final shared-lock RPC migration order', () => {
  assertOrdered(runbook, [
    'supabase_private_follow_requests_setup.sql',
    'supabase_global_account_blocking_setup.sql',
    'supabase_follow_rpc_global_blocking_hardening.sql',
    'supabase_private_follow_approval_hardening.sql',
    'supabase_follow_requests_and_blocked_accounts_rpc_hardening.sql'
  ], 'Follow/block order');
  assert.match(runbook, /final definition of .*request_profile_follow/s);
});

test('rate-limit runbook keeps the allowlist synchronization migration last', () => {
  const sequenceHeading = 'After those base and feature foundations, apply the shared rate-limit scripts in this exact order:';
  const sequenceStart = runbook.indexOf(sequenceHeading);
  assert.ok(sequenceStart >= 0, 'Rate-limit order: numbered migration sequence heading must exist');
  const rateLimitSequence = runbook.slice(sequenceStart);
  assertOrdered(rateLimitSequence, [
    'supabase_meei_live_chat_rate_limit_hardening.sql',
    'supabase_meei_livekit_action_rate_limits.sql',
    'supabase_meei_profile_video_search_rate_limits.sql',
    'supabase_meei_messaging_send_guard.sql',
    'supabase_meei_conversation_creation_guard.sql',
    'supabase_meei_live_pk_battle_core.sql',
    'supabase_meei_live_pk_rate_limits.sql',
    'supabase_meei_rate_limit_action_allowlist_fix.sql'
  ], 'Rate-limit order');
  assert.match(runbook, /\*\*must be last\*\*/i);
  assert.match(runbook, /Never apply one of those older definitions after step 9/i);
  assert.match(runbook, /do not apply it twice unnecessarily/i);
});

test('runbook requires staging validation and explicit owner approval before production', () => {
  assert.match(runbook, /two distinct real test accounts/i);
  assert.match(runbook, /explicit owner approval/i);
  assert.match(runbook, /does not apply SQL to any Supabase project/i);
});


test('profile video view-count migration is documented after its required foundations', () => {
  const sectionStart = runbook.indexOf('## Profile and public-feed unique video view counts');
  assert.ok(sectionStart >= 0, 'Profile view-count migration section must exist');
  const section = runbook.slice(sectionStart);
  const orderedFoundationsStart = section.indexOf('1. `schema.sql`');
  assert.ok(orderedFoundationsStart >= 0, 'Profile view-count migration: numbered foundation sequence must exist');
  const orderedFoundations = section.slice(orderedFoundationsStart);
  assertOrdered(orderedFoundations, [
    'schema.sql',
    'supabase_private_follow_requests_setup.sql',
    'supabase_global_account_blocking_setup.sql',
    'supabase_search_discovery_setup.sql',
    'supabase_global_blocking_search_live_discovery_hardening.sql',
    'supabase_profile_post_engagement_setup.sql',
    'supabase_live_viewer_and_post_engagement_privacy_hardening.sql',
    'supabase_profile_post_view_counts_setup.sql'
  ], 'Profile view-count migration order');
  assert.match(section, /one row per signed-in viewer account per video/i);
  assert.match(section, /has \*\*not\*\* been applied to the live Supabase project/i);
  assert.match(section, /explicit owner approval/i);
});
