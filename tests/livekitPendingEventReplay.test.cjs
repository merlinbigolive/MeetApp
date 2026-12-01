const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('pending signed LiveKit events replay atomically when their live session is created', () => {
  const sql = readFileSync(
    join(__dirname, '..', 'supabase/drafts/livekit_pending_event_replay.sql'),
    'utf8',
  );

  assert.match(sql, /after insert or update of provider_room_name/i);
  assert.match(sql, /where room_name = new\.provider_room_name[\s\S]*?and processed_at is null/i);
  assert.match(sql, /order by event_created_at, received_at, event_id/i);
  assert.match(sql, /for update/i);
  assert.match(sql, /participant_joined/);
  assert.match(sql, /participant_left|participant_connection_aborted/);
  assert.match(sql, /room_finished/);
  assert.match(sql, /participant_identity <> new\.user_id/i);
  assert.match(sql, /on conflict \(session_id, participant_sid\) do update/i);
  assert.match(sql, /set processed_at = now\(\)/i);
  assert.match(sql, /security invoker/i);
  assert.doesNotMatch(sql, /security definer/i);
  assert.match(sql, /revoke all on function public\.replay_pending_livekit_events_for_session\(\)[\s\S]*?from public, anon, authenticated/i);
});
