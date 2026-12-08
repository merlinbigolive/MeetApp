const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveProfileMediaPreviewForSession } = require('../profileMediaSession');

function clientWithSessions(sessions, signedUrl = 'https://signed.example/media') {
  const calls = [];
  let index = 0;
  return {
    calls,
    auth: { async getSession() { calls.push('session'); return { data: { session: sessions[Math.min(index++, sessions.length - 1)] } }; } },
    storage: { from(bucket) { calls.push(['bucket', bucket]); return { async createSignedUrl(path, ttl) {
      calls.push(['sign', path, ttl]); return { data: { signedUrl }, error: null };
    } }; } },
  };
}

const record = { storage_path: 'owner/media/photo.jpg', media_type: 'image', original_name: 'photo.jpg' };

test('resolves media when the same signed-in account remains active', async () => {
  const session = { user: { id: 'viewer-1' } };
  const client = clientWithSessions([session, session]);
  const result = await resolveProfileMediaPreviewForSession({ client, record });
  assert.equal(result.status, 'resolved');
  assert.equal(result.media.uri, 'https://signed.example/media');
  assert.deepEqual(client.calls.filter(call => call === 'session'), ['session', 'session']);
});

test('discards a signed preview if the account changes while signing', async () => {
  const client = clientWithSessions([
    { user: { id: 'viewer-1' } },
    { user: { id: 'viewer-2' } },
  ]);
  const result = await resolveProfileMediaPreviewForSession({ client, record });
  assert.deepEqual(result, { status: 'session-changed', media: null, errorMessage: null });
});

test('does not sign or return media when no account is active', async () => {
  const client = clientWithSessions([null]);
  const result = await resolveProfileMediaPreviewForSession({ client, record });
  assert.deepEqual(result, { status: 'no-session', media: null, errorMessage: null });
  assert.equal(client.calls.some(call => Array.isArray(call) && call[0] === 'sign'), false);
});

test('does not start signing after the viewer has become inactive', async () => {
  const client = clientWithSessions([{ user: { id: 'viewer-1' } }]);
  const result = await resolveProfileMediaPreviewForSession({ client, record, isActive: () => false });
  assert.deepEqual(result, { status: 'inactive', media: null, errorMessage: null });
  assert.equal(client.calls.length, 0);
});

test('discards a result if the viewer becomes inactive during signing', async () => {
  const client = clientWithSessions([{ user: { id: 'viewer-1' } }]);
  let active = true;
  client.storage.from = () => ({ createSignedUrl: async () => { active = false; return { data: { signedUrl: 'https://signed.example/media' }, error: null }; } });
  const result = await resolveProfileMediaPreviewForSession({ client, record, isActive: () => active });
  assert.deepEqual(result, { status: 'inactive', media: null, errorMessage: null });
});

test('propagates an auth-session lookup error before requesting a signed URL', async () => {
  const client = clientWithSessions([{ user: { id: 'viewer-1' } }]);
  client.auth.getSession = async () => ({ data: { session: null }, error: new Error('session lookup failed') });
  await assert.rejects(
    resolveProfileMediaPreviewForSession({ client, record }),
    /session lookup failed/
  );
  assert.equal(client.calls.some(call => Array.isArray(call) && call[0] === 'sign'), false);
});

test('returns an unavailable preview when Storage cannot create a signed URL', async () => {
  const session = { user: { id: 'viewer-1' } };
  const client = clientWithSessions([session, session]);
  client.storage.from = () => ({
    createSignedUrl: async () => ({ data: null, error: new Error('storage signing failed') }),
  });
  const result = await resolveProfileMediaPreviewForSession({ client, record });
  assert.equal(result.status, 'resolved');
  assert.equal(result.media.unavailable, true);
  assert.equal(result.media.uri, '');
  assert.equal(result.errorMessage, 'storage signing failed');
});
