const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

let normalizeLiveKitWebhookEvent;
test.before(async () => {
  ({ normalizeLiveKitWebhookEvent } = await import('../supabase/functions/_shared/livekitWebhookPolicy.mjs'));
});

const event = (overrides = {}) => ({
  id: '123e4567-e89b-42d3-a456-426614174000',
  event: 'participant_joined',
  createdAt: 1796083200,
  room: { name: 'meei-room-1' },
  participant: {
    identity: '123e4567-e89b-42d3-a456-426614174001',
    sid: 'PA_test_1',
  },
  ...overrides,
});

test('normalizes signed participant join into minimal trusted presence fields', () => {
  assert.deepEqual(normalizeLiveKitWebhookEvent(event()), {
    eventId: '123e4567-e89b-42d3-a456-426614174000',
    eventName: 'participant_joined',
    createdAt: 1796083200,
    roomName: 'meei-room-1',
    participantIdentity: '123e4567-e89b-42d3-a456-426614174001',
    participantSid: 'PA_test_1',
    ignored: false,
  });
});

test('ignores non-account and service participant identities', () => {
  const result = normalizeLiveKitWebhookEvent(event({
    participant: { identity: 'egress-worker', sid: 'PA_service' },
  }));
  assert.equal(result.ignored, true);
});

test('normalizes room_finished without participant metadata', () => {
  const result = normalizeLiveKitWebhookEvent(event({
    event: 'room_finished',
    participant: undefined,
  }));
  assert.equal(result.eventName, 'room_finished');
  assert.equal(result.participantIdentity, null);
  assert.equal(result.participantSid, null);
});

test('ignores unrelated signed events without storing payload details', () => {
  const result = normalizeLiveKitWebhookEvent(event({ event: 'track_published' }));
  assert.deepEqual(result, {
    eventId: '123e4567-e89b-42d3-a456-426614174000',
    eventName: 'track_published',
    ignored: true,
  });
});

test('rejects malformed event IDs, timestamps, rooms and participant metadata', () => {
  assert.throws(() => normalizeLiveKitWebhookEvent(event({ id: 'not-a-uuid' })), /event id/);
  assert.throws(() => normalizeLiveKitWebhookEvent(event({ createdAt: 0 })), /createdAt/);
  assert.throws(() => normalizeLiveKitWebhookEvent(event({ room: {} })), /room name/);
  assert.equal(normalizeLiveKitWebhookEvent(event({
    participant: { identity: 'not-a-uuid', sid: 'PA_test' },
  })).ignored, true);
});

test('webhook endpoint verifies the exact raw body before parsing or persistence', () => {
  const source = readFileSync(join(__dirname, '..', 'supabase/functions/livekit-webhook/index.ts'), 'utf8');
  assert.match(source, /const rawBody = await request\.text\(\)/);
  assert.match(source, /receiver\.receive\(rawBody, authorization\)/);
  assert.match(source, /WebhookReceiver\(livekitApiKey, livekitApiSecret\)/);
  assert.doesNotMatch(source, /request\.json\(\)/);
});

test('analytics SQL is idempotent, server-only and records verified connection intervals', () => {
  const sql = readFileSync(join(__dirname, '..', 'supabase/drafts/livekit_webhook_analytics.sql'), 'utf8');
  assert.match(sql, /event_id uuid primary key/i);
  assert.match(sql, /on conflict \(event_id\) do nothing/i);
  assert.match(sql, /alter table public\.livekit_webhook_events enable row level security/i);
  assert.match(sql, /revoke all on public\.livekit_webhook_events from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.ingest_livekit_webhook_event/i);
  assert.match(sql, /participant_joined/);
  assert.match(sql, /participant_left/);
  assert.match(sql, /participant_connection_aborted/);
  assert.match(sql, /room_finished/);
  assert.match(sql, /p_participant_identity <> v_creator_id/i);
});

test('database persistence failures return retryable 5xx, not signature 401', () => {
  const source = readFileSync(join(__dirname, '..', 'supabase/functions/livekit-webhook/index.ts'), 'utf8');
  assert.match(source, /LiveKit webhook signature verification failed:[\s\S]*?return json\(\{ error: "Invalid LiveKit webhook signature\." \}, 401\)/);
  assert.match(source, /LiveKit webhook persistence failed:[\s\S]*?return json\(\{ error: "Webhook could not be recorded\." \}, 500\)/);
});
test('unmatched signed events remain pending and replay after the live session exists', () => {
  const sql = readFileSync(join(__dirname, '..', 'supabase/drafts/livekit_webhook_analytics.sql'), 'utf8');
  assert.match(sql, /processed_at timestamptz/i);
  assert.match(sql, /where processed_at is null/i);
  assert.match(sql, /order by event_created_at, received_at, event_id/i);
  assert.match(sql, /processed_events/i);
});

test('rolling metrics merge overlapping viewer sessions and expose only verified presence metrics', () => {
  const sql = readFileSync(join(__dirname, '..', 'supabase/drafts/livekit_webhook_analytics.sql'), 'utf8');
  assert.match(sql, /get_live_creator_rolling_metrics/);
  assert.match(sql, /range_agg\\(tstzrange/);
  assert.match(sql, /count\\(distinct viewer_id\\)/);
  assert.match(sql, /order by event_at, delta/);
  assert.match(sql, /interval '30 days'/);
  assert.match(sql, /interval '90 seconds'/);
  assert.match(sql, /revoke all on function public\\.get_live_creator_rolling_metrics\\(timestamptz\\)[\\s\\S]*?to service_role/i);
});
