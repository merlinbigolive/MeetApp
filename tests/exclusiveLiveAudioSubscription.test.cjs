const test = require('node:test');
const assert = require('node:assert/strict');

let createExclusiveLiveAudioSubscriptionController;

test.before(async () => {
  ({ createExclusiveLiveAudioSubscriptionController } = await import(
    '../src/live/exclusiveLiveAudioSubscription.mjs'
  ));
});

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function makePublication(trackSid, calls, confirmationGates = {}) {
  return {
    trackSid,
    setSubscribed(subscribed) {
      calls.push([trackSid, subscribed]);
      const gate = subscribed ? confirmationGates.onSubscribe : confirmationGates.onUnsubscribe;
      gate?.resolve();
    },
  };
}

function makeController(gates = {}) {
  return createExclusiveLiveAudioSubscriptionController({
    waitForSubscribed: (trackSid) => {
      gates.events?.push(['wait-subscribed', trackSid]);
      return gates.subscribe?.[trackSid]?.promise ?? Promise.resolve();
    },
    waitForUnsubscribed: (trackSid) => {
      gates.events?.push(['wait-unsubscribed', trackSid]);
      return gates.unsubscribe?.[trackSid]?.promise ?? Promise.resolve();
    },
  });
}

test('waits for TrackUnsubscribed confirmation before requesting the translated track', async () => {
  const calls = [];
  const unsubscribeGate = deferred();
  const events = [];
  const controller = makeController({
    events,
    unsubscribe: { original: unsubscribeGate },
  });
  const original = makePublication('original', calls);
  const translated = makePublication('translated-hi-female', calls);

  await controller.select(original);
  const switching = controller.select(translated);
  await Promise.resolve();

  assert.deepEqual(calls, [['original', true], ['original', false]]);
  assert.deepEqual(events.slice(-1), [['wait-unsubscribed', 'original']]);

  unsubscribeGate.resolve();
  await switching;

  assert.deepEqual(calls, [
    ['original', true],
    ['original', false],
    ['translated-hi-female', true],
  ]);
  assert.equal(controller.getActiveTrackSid(), 'translated-hi-female');
});

test('waits for TrackSubscribed confirmation before reporting the new audio active', async () => {
  const calls = [];
  const subscribeGate = deferred();
  const controller = makeController({
    subscribe: { translated: subscribeGate },
  });
  const translated = makePublication('translated', calls);

  const switching = controller.select(translated);
  await Promise.resolve();

  assert.deepEqual(calls, [['translated', true]]);
  assert.equal(controller.getActiveTrackSid(), null);

  subscribeGate.resolve();
  await switching;
  assert.equal(controller.getActiveTrackSid(), 'translated');
});

test('rapid changes coalesce to the latest requested publication', async () => {
  const calls = [];
  const unsubscribeGate = deferred();
  const controller = makeController({
    unsubscribe: { original: unsubscribeGate },
  });

  await controller.select(makePublication('original', calls));
  const first = controller.select(makePublication('stale-hi-male', calls));
  await Promise.resolve();
  const latest = controller.select(makePublication('latest-en-female', calls));
  unsubscribeGate.resolve();
  await Promise.all([first, latest]);

  assert.deepEqual(calls, [
    ['original', true],
    ['original', false],
    ['latest-en-female', true],
  ]);
  assert.equal(controller.getActiveTrackSid(), 'latest-en-female');
});

test('null selection confirms unsubscription before becoming silent', async () => {
  const calls = [];
  const unsubscribeGate = deferred();
  const controller = makeController({
    unsubscribe: { original: unsubscribeGate },
  });

  await controller.select(makePublication('original', calls));
  const switching = controller.select(null);
  await Promise.resolve();
  assert.deepEqual(calls, [['original', true], ['original', false]]);
  assert.equal(controller.getActiveTrackSid(), 'original');

  unsubscribeGate.resolve();
  await switching;
  assert.equal(controller.getActiveTrackSid(), null);
});

test('does not request a new publication when old-track unsubscribe confirmation fails', async () => {
  const calls = [];
  const controller = createExclusiveLiveAudioSubscriptionController({
    waitForSubscribed: async () => undefined,
    waitForUnsubscribed: async () => { throw new Error('unsubscribe confirmation timeout'); },
  });
  await controller.select(makePublication('original', calls));

  await assert.rejects(
    controller.select(makePublication('translated', calls)),
    /unsubscribe confirmation timeout/
  );
  assert.deepEqual(calls, [['original', true], ['original', false]]);
  assert.equal(controller.getActiveTrackSid(), 'original');
});

test('rejects malformed publications and missing confirmation callbacks', () => {
  assert.throws(() => createExclusiveLiveAudioSubscriptionController({}), /confirmation callbacks/);
  const controller = makeController();
  assert.throws(() => controller.select({ trackSid: '', setSubscribed() {} }), /trackSid/);
  assert.throws(() => controller.select({ trackSid: 'missing-method' }), /setSubscribed function/);
});
