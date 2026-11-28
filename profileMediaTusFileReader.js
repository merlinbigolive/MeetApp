function createProfileMediaTusFileReader({ openReadHandle, createBlob } = {}) {
  if (typeof openReadHandle !== 'function') {
    throw new TypeError('openReadHandle must be a function');
  }

  const makeBlob = createBlob || ((parts) => {
    if (typeof Blob !== 'function') throw new Error('Blob is not available in this runtime');
    return new Blob(parts);
  });

  return {
    async openFile(input, chunkSize) {
      const uri = typeof input?.uri === 'string' ? input.uri : '';
      if (!uri) throw new Error('A readable local file URI is required');

      const configuredChunkSize = Number(chunkSize);
      const maxChunkSize = Number.isFinite(configuredChunkSize)
        ? configuredChunkSize
        : Number.POSITIVE_INFINITY;
      if (maxChunkSize <= 0) throw new Error('chunkSize must be greater than zero');

      const initialHandle = await openReadHandle(uri);
      let fileSize;
      try {
        fileSize = initialHandle?.size;
        if (!Number.isSafeInteger(fileSize) || fileSize < 0) {
          throw new Error('The selected file size is unavailable or invalid');
        }
      } finally {
        initialHandle?.close?.();
      }

      let closed = false;
      return {
        size: fileSize,
        async slice(start, end) {
          if (closed) throw new Error('The TUS file source is already closed');
          if (!Number.isSafeInteger(start) || start < 0 || start > fileSize) {
            throw new RangeError('Invalid TUS slice start offset');
          }
          if (!(end === Number.POSITIVE_INFINITY || Number.isSafeInteger(end)) || end < start) {
            throw new RangeError('Invalid TUS slice end offset');
          }
          if (start === fileSize) return { value: null, done: true };

          const boundedEnd = Math.min(end, fileSize);
          const requestedLength = boundedEnd - start;
          if (requestedLength <= 0 || requestedLength > maxChunkSize) {
            throw new RangeError('TUS requested a slice outside the configured chunk limit');
          }

          const handle = await openReadHandle(uri);
          try {
            if (handle?.size !== fileSize) {
              throw new Error('The local media file changed during upload');
            }
            handle.offset = start;
            const bytes = await handle.readBytes(requestedLength);
            if (!(bytes instanceof Uint8Array)) {
              throw new Error('The local file reader did not return a Uint8Array');
            }
            if (bytes.byteLength !== requestedLength) {
              throw new Error('The local media file is truncated or could not be fully read');
            }

            const body = makeBlob([bytes]);
            if (!body || body.size !== bytes.byteLength) {
              throw new Error('The bounded TUS request body has an invalid byte size');
            }

            return { value: body, done: boundedEnd === fileSize };
          } finally {
            handle?.close?.();
          }
        },
        close() {
          closed = true;
        },
      };
    },
  };
}

module.exports = { createProfileMediaTusFileReader };
