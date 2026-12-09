const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PROFILE_MEDIA_TUS_CHUNK_SIZE,
  encodeBase64Utf8,
  getResumableUploadEndpoint,
  uploadProfileMediaResumable,
} = require('../profileMediaUpload');

function response(status, headers = {}) {
  return { status, headers: { get: name => headers[name] ?? headers[name.toLowerCase()] ?? null } };
}

function fakeFile(bytes, handleState) {
  return {
    size: bytes.length,
    open() {
      return {
        get offset() { return handleState.offset; },
        set offset(value) { handleState.offset = value; },
        readBytes(length) {
          const chunk = bytes.slice(handleState.offset, handleState.offset + length);
          handleState.offset += chunk.length;
          return chunk;
        },
        close() { handleState.closed = true; },
      };
    },
  };
}

test('uses the direct Supabase Storage hostname for project URLs', () => {
  assert.equal(
    getResumableUploadEndpoint('https://project-ref.supabase.co'),
    'https://project-ref.storage.supabase.co/storage/v1/upload/resumable',
  );
});

test('encodes UTF-8 metadata correctly', () => {
  assert.equal(encodeBase64Utf8('MEEi'), 'TUVFaQ==');
  assert.equal(encodeBase64Utf8('हाय'), '4KS54KS+4KSv');
});

test('uploads file data in bounded chunks and closes the file handle', async () => {
  const bytes = Uint8Array.from([1, 2, 3, 4, 5, 6, 7]);
  const state = { offset: 0, closed: false };
  const requests = [];
  const progress = [];
  const result = await uploadProfileMediaResumable({
    uri: 'file:///cache/video.mp4',
    supabaseUrl: 'https://project-ref.supabase.co',
    anonKey: 'anon',
    accessToken: 'access-token',
    bucketName: 'usay-media',
    objectName: 'user-id/posts/video.mp4',
    contentType: 'video/mp4',
    fileFactory: () => fakeFile(bytes, state),
    chunkSize: 3,
    retryDelaysMs: [0],
    onProgress: value => progress.push(value),
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      if (options.method === 'POST') return response(201, { Location: '/storage/v1/upload/resumable/session-1' });
      if (options.method === 'PATCH') {
        const next = Number(options.headers['Upload-Offset']) + options.body.byteLength;
        return response(204, { 'Upload-Offset': String(next) });
      }
      throw new Error('Unexpected request method: ' + options.method);
    },
  });

  assert.deepEqual(requests.filter(item => item.options.method === 'PATCH').map(item => Array.from(item.options.body)), [
    [1, 2, 3], [4, 5, 6], [7],
  ]);
  assert.equal(requests[0].options.headers['Upload-Length'], '7');
  assert.match(requests[0].options.headers['Upload-Metadata'], /bucketName/);
  assert.equal(result.bytesUploaded, 7);
  assert.equal(state.closed, true);
  assert.deepEqual(progress, [
    { bytesUploaded: 0, bytesTotal: 7 },
    { bytesUploaded: 3, bytesTotal: 7 },
    { bytesUploaded: 6, bytesTotal: 7 },
    { bytesUploaded: 7, bytesTotal: 7 },
  ]);
});

test('reconciles a lost PATCH response with HEAD before retrying', async () => {
  const bytes = Uint8Array.from([10, 11, 12, 13]);
  const state = { offset: 0, closed: false };
  const methods = [];
  const result = await uploadProfileMediaResumable({
    uri: 'file:///cache/video.mp4',
    supabaseUrl: 'https://project-ref.supabase.co',
    anonKey: 'anon',
    accessToken: 'access-token',
    bucketName: 'usay-media',
    objectName: 'user-id/posts/video.mp4',
    contentType: 'video/mp4',
    fileFactory: () => fakeFile(bytes, state),
    chunkSize: 4,
    retryDelaysMs: [0, 0],
    sleep: async () => {},
    fetchImpl: async (_url, options) => {
      methods.push(options.method);
      if (options.method === 'POST') return response(201, { Location: '/session-2' });
      if (options.method === 'PATCH') {
        // Simulate server acceptance followed by a lost response.
        return response(500);
      }
      if (options.method === 'HEAD') return response(200, { 'Upload-Offset': '4' });
      throw new Error('Unexpected method');
    },
  });
  assert.deepEqual(methods, ['POST', 'PATCH', 'HEAD']);
  assert.equal(result.bytesUploaded, 4);
  assert.equal(state.closed, true);
});

test('fails closed when the file cannot be read exactly and always closes its handle', async () => {
  const state = { offset: 0, closed: false };
  await assert.rejects(() => uploadProfileMediaResumable({
    uri: 'file:///cache/broken.mp4',
    supabaseUrl: 'https://project-ref.supabase.co',
    anonKey: 'anon',
    accessToken: 'access-token',
    bucketName: 'usay-media',
    objectName: 'user-id/posts/broken.mp4',
    contentType: 'video/mp4',
    fileFactory: () => ({
      size: 4,
      open: () => ({
        get offset() { return state.offset; },
        set offset(value) { state.offset = value; },
        readBytes: () => new Uint8Array([1, 2]),
        close: () => { state.closed = true; },
      }),
    }),
    chunkSize: 4,
    retryDelaysMs: [0],
    fetchImpl: async (_url, options) => options.method === 'POST'
      ? response(201, { Location: '/session-3' })
      : response(204, { 'Upload-Offset': '4' }),
  }), /could not be read completely/);
  assert.equal(state.closed, true);
});

test('rejects missing authentication and invalid file size before starting a network request', async () => {
  let networkCalls = 0;
  await assert.rejects(() => uploadProfileMediaResumable({
    uri: 'file:///cache/video.mp4',
    supabaseUrl: 'https://project-ref.supabase.co',
    anonKey: 'anon',
    accessToken: '',
    bucketName: 'usay-media',
    objectName: 'user-id/posts/video.mp4',
    contentType: 'video/mp4',
    fileFactory: () => fakeFile(new Uint8Array([1]), { offset: 0, closed: false }),
    fetchImpl: async () => { networkCalls += 1; return response(201); },
  }), /missing required/);
  assert.equal(networkCalls, 0);
  assert.equal(PROFILE_MEDIA_TUS_CHUNK_SIZE, 6 * 1024 * 1024);
});

test('does not retry permanent storage rejections', async () => {
  const state = { offset: 0, closed: false };
  const methods = [];
  await assert.rejects(() => uploadProfileMediaResumable({
    uri: 'file:///cache/video.mp4',
    supabaseUrl: 'https://project-ref.supabase.co',
    anonKey: 'anon',
    accessToken: 'access-token',
    bucketName: 'usay-media',
    objectName: 'user-id/posts/video.mp4',
    contentType: 'video/mp4',
    fileFactory: () => fakeFile(new Uint8Array([1]), state),
    chunkSize: 1,
    retryDelaysMs: [0, 0, 0],
    fetchImpl: async (_url, options) => {
      methods.push(options.method);
      if (options.method === 'POST') return response(201, { Location: '/session-4' });
      return response(400);
    },
  }), /rejected a media upload chunk/);
  assert.deepEqual(methods, ['POST', 'PATCH']);
  assert.equal(state.closed, true);
});

test('rejects insecure Supabase URLs and cross-origin TUS session URLs', async () => {
  assert.throws(
    () => getResumableUploadEndpoint('http://project-ref.supabase.co'),
    /secure HTTPS/,
  );
  const state = { offset: 0, closed: false };
  await assert.rejects(() => uploadProfileMediaResumable({
    uri: 'file:///cache/video.mp4',
    supabaseUrl: 'https://project-ref.supabase.co',
    anonKey: 'anon',
    accessToken: 'access-token',
    bucketName: 'usay-media',
    objectName: 'user-id/posts/video.mp4',
    contentType: 'video/mp4',
    fileFactory: () => fakeFile(new Uint8Array([1]), state),
    fetchImpl: async () => response(201, { Location: 'https://attacker.example/session' }),
  }), /unsafe resumable upload URL/);
  assert.equal(state.closed, true);
});
