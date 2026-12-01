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
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function publication(trackSid, requests) {
  return {
    trackSid,
    setSubscribed(subscribed) {
      requests.push({ trackSid, subscribed });
    },
  };
}

test('original → translated → original never requests overlapping audio subscriptions', async () => {
  const requests = [];
  const originalUnsubscribed = deferred();
  const translatedUnsubscribed = deferred();
  const controller = createExclusiveLiveAudioSubscriptionController({
    waitForSubscribed: async () => {},
    waitForUnsubscribed(trackSid) {
      if (trackSid === 'original') return originalUnsubscribed.promise;
      if (trackSid === 'translated-en-female') return translatedUnsubscribed.promise;
      return Promise.resolve();
    },
  });

  await controller.select(publication('original', requests));
  assert.equal(controller.getActiveTrackSid(), 'original');

  const toTranslation = controller.select(
    publication('translated-en-female', requests)
  );
  await Promise.resolve();
  assert.deepEqual(requests, [
    { trackSid: 'original', subscribed: true },
    { trackSid: 'original', subscribed: false },
  ]);
  assert.equal(controller.getActiveTrackSid(), 'original');

  originalUnsubscribed.resolve();
  await toTranslation;
  assert.equal(controller.getActiveTrackSid(), 'translated-en-female');

  const backToOriginal = controller.select(publication('original', requests));
  await Promise.resolve();
  assert.deepEqual(requests, [
    { trackSid: 'original', subscribed: true },
    { trackSid: 'original', subscribed: false },
    { trackSid: 'translated-en-female', subscribed: true },
    { trackSid: 'translated-en-female', subscribed: false },
  ]);
  assert.equal(controller.getActiveTrackSid(), 'translated-en-female');

  translatedUnsubscribed.resolve();
  await backToOriginal;
  assert.deepEqual(requests, [
    { trackSid: 'original', subscribed: true },
    { trackSid: 'original', subscribed: false },
    { trackSid: 'translated-en-female', subscribed: true },
    { trackSid: 'translated-en-female', subscribed: false },
    { trackSid: 'original', subscribed: true },
  ]);
  assert.equal(controller.getActiveTrackSid(), 'original');
});
