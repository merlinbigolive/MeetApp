const test = require('node:test');
const assert = require('node:assert/strict');

let createExclusiveAudioSubscriptionController;

test.before(async () => {
  ({ createExclusiveAudioSubscriptionController } = await import(
    '../src/live/translationAudioSubscription.mjs'
  ));
});

function publication(sid, calls, options = {}) {
  return {
    sid,
    async setSubscribed(subscribed) {
      calls.push([sid, subscribed]);
      if (options.beforeChange) await options.beforeChange(sid, subscribed);
      if (options.failOn === subscribed) throw new Error(options.errorMessage || 'subscription failed');
    },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

test('switches from original to translated only after original unsubscribe resolves', async () => {
  const calls = [];
  const gate = deferred();
  const original = publication('original', calls, {
    beforeChange: async (_sid, subscribed) => {
      if (!subscribed) await gate.promise;
    },
  });
  const translated = publication('translated-hi-female', calls);
  const controller = createExclusiveAudioSubscriptionController();

  await controller.select(original);
  const switching = controller.select(translated);
  await Promise.resolve();

  assert.deepEqual(calls, [['original', true], ['original', false]]);
  gate.resolve();
  await switching;

  assert.deepEqual(calls, [
    ['original', true],
    ['original', false],
    ['translated-hi-female', true],
  ]);
  assert.equal(controller.getActivePublicationId(), 'translated-hi-female');
});

test('coalesces rapid selections and never subscribes an intermediate stale choice', async () => {
  const calls = [];
  const gate = deferred();
  const original = publication('original', calls, {
    beforeChange: async (_sid, subscribed) => {
      if (!subscribed) await gate.promise;
    },
  });
  const stale = publication('translated-hi-male', calls);
  const latest = publication('translated-en-female', calls);
  const controller = createExclusiveAudioSubscriptionController();

  await controller.select(original);
  const firstSwitch = controller.select(stale);
  await Promise.resolve();
  const latestSwitch = controller.select(latest);
  gate.resolve();
  await Promise.all([firstSwitch, latestSwitch]);

  assert.deepEqual(calls, [
    ['original', true],
    ['original', false],
    ['translated-en-female', true],
  ]);
  assert.equal(controller.getActivePublicationId(), 'translated-en-female');
});

test('null cleanly unsubscribes the active publication', async () => {
  const calls = [];
  const controller = createExclusiveAudioSubscriptionController();
  await controller.select(publication('original', calls));
  await controller.select(null);

  assert.deepEqual(calls, [['original', true], ['original', false]]);
  assert.equal(controller.getActivePublicationId(), null);
});

test('does not subscribe the next track if previous unsubscribe fails', async () => {
  const calls = [];
  const controller = createExclusiveAudioSubscriptionController();
  const original = publication('original', calls, {
    failOn: false,
    errorMessage: 'unsubscribe failed',
  });
  await controller.select(original);

  await assert.rejects(
    controller.select(publication('translated', calls)),
    /unsubscribe failed/
  );
  assert.deepEqual(calls, [['original', true], ['original', false]]);
  assert.equal(controller.getActivePublicationId(), 'original');
});

test('recovers the serialized queue after a failed subscription', async () => {
  const calls = [];
  const controller = createExclusiveAudioSubscriptionController();

  await assert.rejects(
    controller.select(publication('broken', calls, {
      failOn: true,
      errorMessage: 'subscribe failed',
    })),
    /subscribe failed/
  );

  await controller.select(publication('working', calls));
  assert.deepEqual(calls, [
    ['broken', true],
    ['working', true],
  ]);
  assert.equal(controller.getActivePublicationId(), 'working');
});

test('rejects malformed publications', async () => {
  const controller = createExclusiveAudioSubscriptionController();
  assert.throws(() => controller.select({ sid: '', setSubscribed() {} }), /non-empty sid/);
  assert.throws(() => controller.select({ sid: 'missing-method' }), /setSubscribed function/);
});
