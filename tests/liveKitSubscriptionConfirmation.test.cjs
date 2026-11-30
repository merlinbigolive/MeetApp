const test = require('node:test');
const assert = require('node:assert/strict');

let createLiveKitSubscriptionConfirmation;

test.before(async () => {
  ({ createLiveKitSubscriptionConfirmation } = await import(
    '../src/live/liveKitSubscriptionConfirmation.mjs'
  ));
});

class FakeRoom {
  listeners = new Map();

  on(event, listener) {
    const current = this.listeners.get(event) ?? new Set();
    current.add(listener);
    this.listeners.set(event, current);
  }

  off(event, listener) {
    this.listeners.get(event)?.delete(listener);
  }

  emit(event, ...args) {
    for (const listener of [...(this.listeners.get(event) ?? [])]) listener(...args);
  }

  listenerCount() {
    return [...this.listeners.values()].reduce((sum, listeners) => sum + listeners.size, 0);
  }
}

const publication = (trackSid) => ({ trackSid });

test('confirms subscription only for matching TrackSubscribed publication', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room);
  const waiting = confirmation.waitForSubscribed('TR_target');

  room.emit('trackSubscribed', {}, publication('TR_other'));
  assert.ok(room.listenerCount() > 0);
  room.emit('trackSubscribed', {}, publication('TR_target'));

  await waiting;
  assert.equal(room.listenerCount(), 0);
  confirmation.dispose();
});

test('confirms unsubscription from matching TrackUnsubscribed publication', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room);
  const waiting = confirmation.waitForUnsubscribed('TR_audio');

  room.emit('trackUnsubscribed', {}, publication('TR_audio'));
  await waiting;

  assert.equal(room.listenerCount(), 0);
  confirmation.dispose();
});

test('rejects a failed subscription and cleans up listeners', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room);
  const waiting = confirmation.waitForSubscribed('TR_bad');

  room.emit('trackSubscriptionFailed', 'TR_bad');
  await assert.rejects(waiting, /subscription failed/);
  assert.equal(room.listenerCount(), 0);
  confirmation.dispose();
});

test('treats an unpublished active track as safely unsubscribed', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room);
  const waiting = confirmation.waitForUnsubscribed('TR_removed');

  room.emit('trackUnpublished', publication('TR_removed'));
  await waiting;
  assert.equal(room.listenerCount(), 0);
  confirmation.dispose();
});

test('rejects on disconnect and removes listeners', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room);
  const waiting = confirmation.waitForSubscribed('TR_disconnect');

  room.emit('disconnected');
  await assert.rejects(waiting, /disconnected/);
  assert.equal(room.listenerCount(), 0);
  confirmation.dispose();
});

test('times out instead of assuming a subscription completed', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room, { timeoutMs: 5 });
  await assert.rejects(
    confirmation.waitForSubscribed('TR_timeout'),
    /Timed out waiting/
  );
  assert.equal(room.listenerCount(), 0);
  confirmation.dispose();
});

test('dispose rejects all pending confirmations and prevents new ones', async () => {
  const room = new FakeRoom();
  const confirmation = createLiveKitSubscriptionConfirmation(room);
  const waiting = confirmation.waitForUnsubscribed('TR_pending');

  confirmation.dispose();
  await assert.rejects(waiting, /disposed/);
  await assert.rejects(confirmation.waitForSubscribed('TR_new'), /disposed/);
  assert.equal(room.listenerCount(), 0);
});

test('validates room and timeout configuration', () => {
  assert.throws(() => createLiveKitSubscriptionConfirmation({}), /Room with on\/off/);
  assert.throws(
    () => createLiveKitSubscriptionConfirmation(new FakeRoom(), { timeoutMs: 0 }),
    /positive finite number/
  );
});
