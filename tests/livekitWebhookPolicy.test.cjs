const test = require('node:test');
const assert = require('node:assert/strict');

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
