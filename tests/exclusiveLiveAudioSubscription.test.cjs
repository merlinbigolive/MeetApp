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
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function makePublication(trackSid, calls) {
  return {
    trackSid,
    setSubscribed(subscribed) {
      calls.push([trackSid, subscribed]);
    },
  };
}

function makeController(gates = {}, options = {}) {
  return createExclusiveLiveAudioSubscriptionController({
    waitForSubscribed: (trackSid) => gates.subscribe?.[trackSid]?.promise ?? Promise.resolve(),
    waitForUnsubscribed: (trackSid) => gates.unsubscribe?.[trackSid]?.promise ?? Promise.resolve(),
  }, options);
}

test('waits for old audio unsubscribe before requesting the next publication', async () => {
  const calls = [];
  const gate = deferred();
  const controller = makeController({ unsubscribe: { original: gate } });
  await controller.select(makePublication('original', calls));

  const switching = controller.select(makePublication('translated', calls));
  await Promise.resolve();
  assert.deepEqual(calls, [['original', true], ['original', false]]);
  gate.resolve();
  await switching;
  assert.deepEqual(calls, [['original', true], ['original', false], ['translated', true]]);
  assert.equal(controller.getActiveTrackSid(), 'translated');
});

test('does not report new audio active before TrackSubscribed confirmation', async () => {
  const calls = [];
  const gate = deferred();
  const controller = makeController({ subscribe: { translated: gate } });
  const switching = controller.select(makePublication('translated', calls));
  await Promise.resolve();
  assert.equal(controller.getActiveTrackSid(), null);
  gate.resolve();
  await switching;
  assert.equal(controller.getActiveTrackSid(), 'translated');
});

test('coalesces rapid selection changes to the latest publication', async () => {
  const calls = [];
  const gate = deferred();
  const controller = makeController({ unsubscribe: { original: gate } });
  await controller.select(makePublication('original', calls));
  const stale = controller.select(makePublication('stale', calls));
  await Promise.resolve();
  const latest = controller.select(makePublication('latest', calls));
  gate.resolve();
  await Promise.all([stale, latest]);
  assert.deepEqual(calls, [['original', true], ['original', false], ['latest', true]]);
});

test('null selection confirms unsubscribe before becoming silent', async () => {
  const calls = [];
  const gate = deferred();
  const controller = makeController({ unsubscribe: { original: gate } });
  await controller.select(makePublication('original', calls));
  const switching = controller.select(null);
  await Promise.resolve();
  assert.equal(controller.getActiveTrackSid(), 'original');
  gate.resolve();
  await switching;
  assert.equal(controller.getActiveTrackSid(), null);
});

test('subscribe timeout faults permanently and blocks a late retry', async () => {
  const calls = [];
  const lateSubscribe = deferred();
  const faults = [];
  const controller = makeController({ subscribe: { original: lateSubscribe } }, {
    onFault: error => faults.push(error),
  });
  const first = controller.select(makePublication('original', calls));
  await Promise.resolve();
  const timeout = new Error('subscribe confirmation timeout');
  lateSubscribe.reject(timeout);
  await assert.rejects(first, /subscribe confirmation timeout/);

  // A late TrackSubscribed event cannot make this controller safe again.
  lateSubscribe.resolve();
  await assert.rejects(controller.select(makePublication('translated', calls)), /subscribe confirmation timeout/);
  assert.deepEqual(calls, [['original', true]]);
  assert.equal(controller.isFaulted(), true);
  assert.equal(controller.getFaultError().message, timeout.message);
  assert.equal(faults.length, 1);
});

test('unsubscribe timeout faults and never requests the next publication', async () => {
  const calls = [];
  const lateUnsubscribe = deferred();
  const controller = makeController({ unsubscribe: { original: lateUnsubscribe } });
  await controller.select(makePublication('original', calls));

  const switching = controller.select(makePublication('translated', calls));
  await Promise.resolve();
  lateUnsubscribe.reject(new Error('unsubscribe confirmation timeout'));
  await assert.rejects(switching, /unsubscribe confirmation timeout/);
  lateUnsubscribe.resolve();

  await assert.rejects(controller.select(makePublication('another', calls)), /unsubscribe confirmation timeout/);
  assert.deepEqual(calls, [['original', true], ['original', false]]);
  assert.equal(controller.isFaulted(), true);
  assert.equal(controller.getActiveTrackSid(), 'original');
});

test('synchronous SDK request errors also fault the controller', async () => {
  const controller = makeController();
  const broken = {
    trackSid: 'broken',
    setSubscribed() { throw new Error('SDK request failed'); },
  };
  await assert.rejects(controller.select(broken), /SDK request failed/);
  assert.equal(controller.isFaulted(), true);
  await assert.rejects(controller.select(null), /SDK request failed/);
});

test('rejects invalid publications and invalid confirmation configuration', () => {
  assert.throws(() => createExclusiveLiveAudioSubscriptionController({}), /confirmation callbacks/);
  assert.throws(() => makeController({}, { onFault: true }), /onFault/);
  const controller = makeController();
  assert.throws(() => controller.select({ trackSid: '', setSubscribed() {} }), /trackSid/);
  assert.throws(() => controller.select({ trackSid: 'missing-method' }), /setSubscribed function/);
});
