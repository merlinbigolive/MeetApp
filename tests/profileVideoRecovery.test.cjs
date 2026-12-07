const test = require('node:test');
const assert = require('node:assert/strict');
const { recoverProfileVideoSourceOnError } = require('../profileVideoRecovery');

function makeClient({ session, signedUrl = 'https://signed.example/new', sessionError, signedUrlError } = {}) {
  const calls = [];
  return {
    calls,
    auth: { async getSession() { calls.push('getSession'); return { data: { session }, error: sessionError }; } },
    storage: { from(bucket) { calls.push(['bucket', bucket]); return { async createSignedUrl(path, ttl) {
      calls.push(['sign', path, ttl]);
      return { data: signedUrl ? { signedUrl } : null, error: signedUrlError };
    } }; } },
  };
}

test('refreshes only when the active session owns the storage path and resumes when requested', async () => {
  const client = makeClient({ session: { user: { id: 'owner-1' } } });
  const player = { playCount: 0, play() { this.playCount += 1; } };
  const replacements = [];
  const result = await recoverProfileVideoSourceOnError({
    client, player, storagePath: 'owner-1/profile/photo.mp4', uri: 'https://signed.example/old',
    shouldResumeAfterRecovery: true,
    replaceSource: async (_player, url) => replacements.push(url),
  });
  assert.deepEqual(result, { status: 'refreshed' });
  assert.deepEqual(replacements, ['https://signed.example/new']);
  assert.equal(player.playCount, 1);
});

test('does not request a signed URL when there is no active session', async () => {
  const client = makeClient({ session: null });
  const result = await recoverProfileVideoSourceOnError({
    client, player: { play() {} }, storagePath: 'owner-1/profile/a.mp4', uri: 'old',
  });
  assert.deepEqual(result, { status: 'no-session' });
  assert.equal(client.calls.some(call => Array.isArray(call) && call[0] === 'sign'), false);
});

test('does not request another account media URL after an account switch', async () => {
  const client = makeClient({ session: { user: { id: 'different-user' } } });
  const result = await recoverProfileVideoSourceOnError({
    client, player: { play() {} }, storagePath: 'owner-1/profile/a.mp4', uri: 'old',
  });
  assert.deepEqual(result, { status: 'owner-mismatch' });
  assert.equal(client.calls.some(call => Array.isArray(call) && call[0] === 'sign'), false);
});

test('stops before signing when the component has unmounted', async () => {
  const client = makeClient({ session: { user: { id: 'owner-1' } } });
  const result = await recoverProfileVideoSourceOnError({
    client, player: { play() {} }, storagePath: 'owner-1/profile/a.mp4', uri: 'old', isActive: () => false,
  });
  assert.deepEqual(result, { status: 'inactive' });
  assert.equal(client.calls.length, 0);
});

test('does not resume playback if the component becomes inactive during recovery', async () => {
  const client = makeClient({ session: { user: { id: 'owner-1' } } });
  let active = true;
  const player = { playCount: 0, play() { this.playCount += 1; } };
  const result = await recoverProfileVideoSourceOnError({
    client, player, storagePath: 'owner-1/profile/a.mp4', uri: 'old', shouldResumeAfterRecovery: true,
    isActive: () => active,
    replaceSource: async () => { active = false; },
  });
  assert.deepEqual(result, { status: 'refreshed' });
  assert.equal(player.playCount, 0);
});

test('surfaces session and Storage errors without replacing the source', async () => {
  const sessionFailure = new Error('session unavailable');
  await assert.rejects(recoverProfileVideoSourceOnError({
    client: makeClient({ sessionError: sessionFailure }), player: { play() {} },
    storagePath: 'owner-1/profile/a.mp4', uri: 'old',
  }), /session unavailable/);
  const storageFailure = new Error('signing denied');
  await assert.rejects(recoverProfileVideoSourceOnError({
    client: makeClient({ session: { user: { id: 'owner-1' } }, signedUrlError: storageFailure }),
    player: { play() {} }, storagePath: 'owner-1/profile/a.mp4', uri: 'old',
  }), /signing denied/);
});
