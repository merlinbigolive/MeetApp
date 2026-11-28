const test = require('node:test');
const assert = require('node:assert/strict');
const { createProfileMediaTusFileReader } = require('../profileMediaTusFileReader');

function makeFixture(sourceBytes) {
  const bytes = Uint8Array.from(sourceBytes);
  const handles = [];
  const openReadHandle = (uri) => {
    if (uri === 'file://missing') throw new Error('file missing');
    const handle = {
      size: bytes.length,
      offset: 0,
      closed: false,
      async readBytes(length) {
        if (this.closed) throw new Error('handle closed');
        const result = bytes.slice(this.offset, this.offset + length);
        this.offset += result.byteLength;
        return result;
      },
      close() { this.closed = true; },
    };
    handles.push(handle);
    return handle;
  };
  return { bytes, handles, reader: createProfileMediaTusFileReader({ openReadHandle }) };
}

test('reads the exact requested byte range and returns a bounded Blob body', async () => {
  const { reader, handles } = makeFixture([0, 1, 2, 3, 4, 5, 6, 7]);
  const source = await reader.openFile({ uri: 'file://media' }, 4);
  const result = await source.slice(2, 6);
  assert.equal(source.size, 8);
  assert.equal(result.value.size, 4);
  assert.deepEqual(Array.from(new Uint8Array(await result.value.arrayBuffer())), [2, 3, 4, 5]);
  assert.equal(result.done, false);
  assert.ok(handles.every((handle) => handle.closed));
});

test('reads the final short chunk and marks completion only at EOF', async () => {
  const { reader } = makeFixture([10, 11, 12, 13, 14, 15]);
  const source = await reader.openFile({ uri: 'file://media' }, 4);
  const first = await source.slice(0, 4);
  const last = await source.slice(4, 8);
  assert.equal(first.value.size, 4);
  assert.equal(first.done, false);
  assert.equal(last.value.size, 2);
  assert.equal(last.done, true);
});

test('retrying the same range reads identical bytes using a fresh handle', async () => {
  const { reader, handles } = makeFixture([20, 21, 22, 23, 24, 25]);
  const source = await reader.openFile({ uri: 'file://media' }, 3);
  const first = await source.slice(1, 4);
  const retry = await source.slice(1, 4);
  assert.deepEqual(
    Array.from(new Uint8Array(await first.value.arrayBuffer())),
    Array.from(new Uint8Array(await retry.value.arrayBuffer())),
  );
  assert.ok(handles.every((handle) => handle.closed));
});

test('independent handles prevent offset races between concurrent slices', async () => {
  const { reader, handles } = makeFixture([0, 1, 2, 3, 4, 5, 6, 7]);
  const source = await reader.openFile({ uri: 'file://media' }, 4);
  const [left, right] = await Promise.all([source.slice(0, 4), source.slice(4, 8)]);
  assert.deepEqual(Array.from(new Uint8Array(await left.value.arrayBuffer())), [0, 1, 2, 3]);
  assert.deepEqual(Array.from(new Uint8Array(await right.value.arrayBuffer())), [4, 5, 6, 7]);
  assert.ok(handles.every((handle) => handle.closed));
});

test('rejects missing files, invalid ranges, changed files, and short reads', async () => {
  const missing = createProfileMediaTusFileReader({ openReadHandle: () => { throw new Error('missing'); } });
  await assert.rejects(missing.openFile({ uri: 'file://missing' }, 4), /missing/);

  const { reader } = makeFixture([1, 2, 3, 4]);
  const source = await reader.openFile({ uri: 'file://media' }, 2);
  await assert.rejects(source.slice(-1, 1), /start offset/);
  await assert.rejects(source.slice(0, 3), /chunk limit/);

  let calls = 0;
  const changed = createProfileMediaTusFileReader({
    openReadHandle: () => {
      calls += 1;
      return {
        size: calls === 1 ? 4 : 5,
        offset: 0,
        async readBytes(length) { return new Uint8Array(length); },
        close() {},
      };
    },
  });
  const changedSource = await changed.openFile({ uri: 'file://media' }, 4);
  await assert.rejects(changedSource.slice(0, 4), /changed during upload/);

  const shortRead = createProfileMediaTusFileReader({
    openReadHandle: () => ({
      size: 4,
      offset: 0,
      async readBytes() { return new Uint8Array([1, 2]); },
      close() {},
    }),
  });
  const shortSource = await shortRead.openFile({ uri: 'file://media' }, 4);
  await assert.rejects(shortSource.slice(0, 4), /truncated/);
});

test('closes the source and rejects subsequent reads', async () => {
  const { reader } = makeFixture([1, 2, 3, 4]);
  const source = await reader.openFile({ uri: 'file://media' }, 4);
  source.close();
  await assert.rejects(source.slice(0, 4), /already closed/);
});
