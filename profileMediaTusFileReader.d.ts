export interface ProfileMediaReadHandle {
  readonly size: number | null;
  offset: number | null;
  readBytes(length: number): Promise<Uint8Array>;
  close(): void;
}

export interface ProfileMediaTusFileSource {
  readonly size: number;
  slice(start: number, end: number): Promise<{ value: Blob | null; done: boolean }>;
  close(): void;
}

export interface ProfileMediaTusFileReaderOptions {
  openReadHandle(uri: string): Promise<ProfileMediaReadHandle> | ProfileMediaReadHandle;
  createBlob?: (parts: Uint8Array[]) => Blob;
}

export function createProfileMediaTusFileReader(
  options: ProfileMediaTusFileReaderOptions,
): {
  openFile(input: { uri: string }, chunkSize: number): Promise<ProfileMediaTusFileSource>;
};
