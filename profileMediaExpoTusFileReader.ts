import { File } from 'expo-file-system';
import { createProfileMediaTusFileReader } from './profileMediaTusFileReader';

/**
 * Expo SDK 54 adapter for the isolated disk-backed TUS reader.
 *
 * The caller must supply an app-private, persistent `file://` URI. Picker
 * cache/content URIs must be copied into app-private storage before this
 * adapter is used; this module deliberately does not materialize the file.
 */
export const profileMediaExpoTusFileReader = createProfileMediaTusFileReader({
  openReadHandle(uri) {
    if (!uri.startsWith('file://')) {
      throw new Error('TUS upload requires an app-private file:// media URI');
    }

    const file = new File(uri);
    const handle = file.open();
    const size = handle.size;

    if (typeof size !== 'number' || !Number.isSafeInteger(size) || size < 0) {
      handle.close();
      throw new Error('The app-private media file size is unavailable');
    }

    return {
      size,
      get offset() { return handle.offset; },
      set offset(value: number | null) { handle.offset = value; },
      async readBytes(length: number) {
        return handle.readBytes(length);
      },
      close() { handle.close(); },
    };
  },
});
