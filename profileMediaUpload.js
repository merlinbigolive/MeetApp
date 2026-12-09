const PROFILE_MEDIA_TUS_CHUNK_SIZE = 6 * 1024 * 1024;
const DEFAULT_RETRY_DELAYS_MS = [0, 3000, 5000, 10000, 20000];

function encodeBase64Utf8(value) {
  if (typeof TextEncoder !== 'function') {
    throw new Error('This device does not support safe UTF-8 metadata encoding.');
  }
  const bytes = new TextEncoder().encode(String(value));
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const hasB = index + 1 < bytes.length;
    const hasC = index + 2 < bytes.length;
    const b = hasB ? bytes[index + 1] : 0;
    const c = hasC ? bytes[index + 2] : 0;
    output += alphabet[a >> 2];
    output += alphabet[((a & 3) << 4) | (b >> 4)];
    output += hasB ? alphabet[((b & 15) << 2) | (c >> 6)] : '=';
    output += hasC ? alphabet[c & 63] : '=';
  }
  return output;
}

function getResumableUploadEndpoint(supabaseUrl) {
  const parsed = new URL(supabaseUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Resumable media uploads require a secure HTTPS Supabase URL.');
  }
  const projectHost = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
  if (projectHost) parsed.hostname = projectHost[1] + '.storage.supabase.co';
  parsed.pathname = '/storage/v1/upload/resumable';
  parsed.search = '';
  parsed.hash = '';
  return parsed.toString();
}

function readUploadOffset(response) {
  const raw = response.headers?.get?.('Upload-Offset');
  if (raw === null || raw === undefined || raw === '') {
    throw new Error('Storage did not return a valid resumable upload offset.');
  }
  const offset = Number(raw);
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new Error('Storage returned an invalid resumable upload offset.');
  }
  return offset;
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function uploadProfileMediaResumable({
  uri,
  supabaseUrl,
  anonKey,
  accessToken,
  bucketName,
  objectName,
  contentType,
  fileFactory,
  fetchImpl = fetch,
  chunkSize = PROFILE_MEDIA_TUS_CHUNK_SIZE,
  retryDelaysMs = DEFAULT_RETRY_DELAYS_MS,
  onProgress,
  sleep = wait,
}) {
  if (!uri || !supabaseUrl || !anonKey || !accessToken || !bucketName || !objectName || !contentType) {
    throw new Error('The resumable upload is missing required file or authentication details.');
  }
  if (typeof fileFactory !== 'function' || typeof fetchImpl !== 'function') {
    throw new Error('The resumable upload is not supported in this environment.');
  }
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0) {
    throw new Error('The resumable upload chunk size is invalid.');
  }

  const file = fileFactory(uri);
  const totalBytes = Number(file?.size);
  if (!Number.isSafeInteger(totalBytes) || totalBytes <= 0) {
    throw new Error('The selected media file could not be read or has no content.');
  }

  const handle = file.open();
  let uploadUrl = '';
  try {
    const endpoint = getResumableUploadEndpoint(supabaseUrl);
    const metadata = [
      ['bucketName', bucketName],
      ['objectName', objectName],
      ['contentType', contentType],
      ['cacheControl', '3600'],
    ].map(([key, value]) => key + ' ' + encodeBase64Utf8(value)).join(',');

    const created = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: 'Bearer ' + accessToken,
        'Tus-Resumable': '1.0.0',
        'Upload-Length': String(totalBytes),
        'Upload-Metadata': metadata,
        'x-upsert': 'false',
      },
    });
    if (created.status !== 201) {
      throw new Error('Storage could not start the resumable upload (HTTP ' + created.status + ').');
    }
    const location = created.headers?.get?.('Location');
    if (!location) throw new Error('Storage did not return a resumable upload URL.');
    const resolvedUploadUrl = new URL(location, endpoint);
    if (resolvedUploadUrl.origin !== new URL(endpoint).origin || resolvedUploadUrl.protocol !== 'https:') {
      throw new Error('Storage returned an unsafe resumable upload URL.');
    }
    uploadUrl = resolvedUploadUrl.toString();

    // A TUS creation response is required to return Location, but not
    // Upload-Offset. A newly created upload always starts at byte zero. 
    let offset = 0;
    if (typeof onProgress === 'function') onProgress({ bytesUploaded: 0, bytesTotal: totalBytes });

    while (offset < totalBytes) {
      const expectedLength = Math.min(chunkSize, totalBytes - offset);
      handle.offset = offset;
      const chunk = handle.readBytes(expectedLength);
      if (!chunk || chunk.byteLength !== expectedLength) {
        throw new Error('The selected media file could not be read completely in bounded chunks.');
      }

      let chunkAccepted = false;
      let lastError = null;
      for (let attempt = 0; attempt < retryDelaysMs.length; attempt += 1) {
        if (attempt > 0) await sleep(retryDelaysMs[attempt]);
        try {
          const patched = await fetchImpl(uploadUrl, {
            method: 'PATCH',
            headers: {
              apikey: anonKey,
              Authorization: 'Bearer ' + accessToken,
              'Tus-Resumable': '1.0.0',
              'Upload-Offset': String(offset),
              'Content-Type': 'application/offset+octet-stream',
            },
            body: chunk,
          });
          if (patched.status === 204) {
            const nextOffset = readUploadOffset(patched);
            if (nextOffset !== offset + expectedLength) {
              throw new Error('Storage acknowledged an unexpected upload offset.');
            }
            offset = nextOffset;
            chunkAccepted = true;
            break;
          }
          if (patched.status !== 409 && patched.status !== 429 && patched.status < 500) {
            const fatalError = new Error('Storage rejected a media upload chunk (HTTP ' + patched.status + ').');
            fatalError.nonRetryable = true;
            throw fatalError;
          }
          lastError = new Error('Storage temporarily rejected a media upload chunk (HTTP ' + patched.status + ').');
        } catch (error) {
          if (error?.nonRetryable) throw error;
          lastError = error instanceof Error ? error : new Error(String(error));
        }

        // Reconcile with the server after an interrupted request before retrying
        // so a chunk that was accepted but whose response was lost is not duplicated.
        try {
          const head = await fetchImpl(uploadUrl, {
            method: 'HEAD',
            headers: {
              apikey: anonKey,
              Authorization: 'Bearer ' + accessToken,
              'Tus-Resumable': '1.0.0',
            },
          });
          if (head.status !== 200 && head.status !== 204) {
            throw new Error('Storage could not confirm the resumable upload offset (HTTP ' + head.status + ').');
          }
          const serverOffset = readUploadOffset(head);
          if (serverOffset === offset + expectedLength) {
            offset = serverOffset;
            chunkAccepted = true;
            break;
          }
          if (serverOffset !== offset) {
            throw new Error('Storage upload offset changed unexpectedly; refusing to corrupt the media upload.');
          }
        } catch (reconcileError) {
          lastError = reconcileError instanceof Error ? reconcileError : new Error(String(reconcileError));
        }
      }

      if (!chunkAccepted) {
        throw lastError || new Error('The resumable media upload failed after retries.');
      }
      if (typeof onProgress === 'function') onProgress({ bytesUploaded: offset, bytesTotal: totalBytes });
    }

    return { objectName, bytesUploaded: offset, bytesTotal: totalBytes, uploadUrl };
  } finally {
    try { handle.close(); } catch (_) { /* preserve the original upload error */ }
  }
}

module.exports = {
  PROFILE_MEDIA_TUS_CHUNK_SIZE,
  encodeBase64Utf8,
  getResumableUploadEndpoint,
  uploadProfileMediaResumable,
};
