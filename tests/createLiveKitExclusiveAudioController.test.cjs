const test = require('node:test');
const assert = require('node:assert/strict');

let createLiveKitExclusiveAudioController;

test.before(async () => {
  ({ createLiveKitExclusiveAudioController } = await import(
    '../src/live/createLiveKitExclusiveAudioController.mjs'
  ));
});

class FakeRoom {
  listeners = new Map();
  on(event, callback) {
    const set = this.listeners.get(event) ?? new Set();
    set.add(callback);
    this.listeners.set(event, set);
  }
  off(event, callback) {
    this.listeners.get(event)?.delete(callback);
  }
  emit(event, ...args) {
    for (const callback of [...(this.listeners.get(event) ?? [])]) callback(...args);
  }
  countListeners() {
    return [...this.listeners.values()].reduce((total, set) => total + set.size, 0);
  }
}

function fakePublication(trackSid, room, calls) {
  return {
    trackSid,
    setSubscribed(subscribed) {
      calls.push([trackSid, subscribed]);
      if (subscribed) room.emit('trackSubscribed', {}, { trackSid });
      else room.emit('trackUnsubscribed', {}, { trackSid });
    },
  };
}

test('composes LiveKit events and controller into an exclusive audio switch', async () => {
  const room = new FakeRoom();
  const calls = [];
  const controller = createLiveKitExclusiveAudioController(room);
  const original = fakePublication('TR_original', room, calls);
  const translated = fakePublication('TR_hi_female', room, calls);

  await controller.select(original);
  await controller.select(translated);

  assert.deepEqual(calls, [
    ['TR_original', true],
    ['TR_original', false],
    ['TR_hi_female', true],
  ]);
  assert.equal(controller.getActiveTrackSid(), 'TR_hi_female');

  controller.dispose();
  assert.equal(room.countListeners(), 0);
});

test('switches to silence and releases every room listener on dispose', async () => {
  const room = new FakeRoom();
  const calls = [];
  const controller = createLiveKitExclusiveAudioController(room);

  await controller.select(fakePublication('TR_original', room, calls));
  await controller.select(null);

  assert.deepEqual(calls, [['TR_original', true], ['TR_original', false]]);
  assert.equal(controller.getActiveTrackSid(), null);

  controller.dispose();
  assert.equal(room.countListeners(), 0);
});
