const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const edge = readFileSync(join(__dirname, '..', 'supabase/functions/livekit-control/index.ts'), 'utf8');

function getRateLimitedActions() {
  const match = edge.match(/const livekitRateLimitActions = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(match, 'Live action rate-limit set must exist');
  return match[1];
}

test('creators can start, activate, end and cancel Live without an action-count rate limit', () => {
  const actions = getRateLimitedActions();
  for (const action of ['start', 'activate', 'end', 'cancel']) {
    assert.equal(actions.includes('"' + action + '"') || actions.includes("'" + action + "'"), false, action + ' must not be rate-limited');
  }
});

test('Live keeps one active broadcast per creator and rejects duplicate concurrent sessions', () => {
  assert.match(edge, /\.from\("live_sessions"\)[\s\S]*?\.eq\("user_id", user\.id\)[\s\S]*?\.eq\("status", "live"\)/);
  assert.match(edge, /You already have an active Live session/);
});

test('viewer, chat, moderation, heartbeat and PK protections remain rate-limited', () => {
  const actions = getRateLimitedActions();
  for (const action of ['join', 'moderate', 'heartbeat', 'pk_invite', 'pk_respond', 'pk_join', 'pk_moderate', 'pk_end', 'pk_inbox', 'chat_join']) {
    assert.ok(actions.includes('"' + action + '"') || actions.includes("'" + action + "'"), action + ' should stay rate-limited');
  }
});
