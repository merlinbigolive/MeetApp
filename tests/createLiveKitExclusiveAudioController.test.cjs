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

test('retired room late events cannot affect a replacement room controller', async () => {
  const oldRoom = new FakeRoom();
  const newRoom = new FakeRoom();
  const oldCalls = [];
  const newCalls = [];
  const oldController = createLiveKitExclusiveAudioController(oldRoom);
  const oldPublication = fakePublication('TR_old', oldRoom, oldCalls);

  await oldController.select(oldPublication);
  oldController.dispose();

  const newController = createLiveKitExclusiveAudioController(newRoom);
  const newPublication = fakePublication('TR_new', newRoom, newCalls);
  await newController.select(newPublication);

  // These late events belong to the retired Room and must have no listeners.
  oldRoom.emit('trackUnsubscribed', {}, { trackSid: 'TR_old' });
  oldRoom.emit('trackSubscribed', {}, { trackSid: 'TR_late_old' });

  assert.equal(oldRoom.countListeners(), 0);
  assert.equal(newController.getActiveTrackSid(), 'TR_new');
  assert.deepEqual(newCalls, [['TR_new', true]]);

  await assert.rejects(
    oldController.select(oldPublication),
    /controller is disposed/
  );
  assert.equal(newController.getActiveTrackSid(), 'TR_new');

  newController.dispose();
  assert.equal(newRoom.countListeners(), 0);
});

test('disposing with a pending confirmation suppresses teardown fault callbacks', async () => {
  const room = new FakeRoom();
  let faultCalls = 0;
  const controller = createLiveKitExclusiveAudioController(room, {
    timeoutMs: 1000,
    onFault() {
      faultCalls += 1;
    },
  });
  const pending = controller.select({
    trackSid: 'TR_pending',
    setSubscribed() {},
  });

  controller.dispose();
  await assert.rejects(pending, /disposed/);
  assert.equal(faultCalls, 0);
  assert.equal(room.countListeners(), 0);
  await assert.rejects(controller.select(null), /controller is disposed/);
});
