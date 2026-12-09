export const PROFILE_MEDIA_TUS_CHUNK_SIZE: number;

export function encodeBase64Utf8(value: string): string;
export function getResumableUploadEndpoint(supabaseUrl: string): string;

export interface ProfileMediaUploadProgress {
  bytesUploaded: number;
  bytesTotal: number;
}

export interface ProfileMediaUploadResult {
  objectName: string;
  bytesUploaded: number;
  bytesTotal: number;
  uploadUrl: string;
}

export function uploadProfileMediaResumable(options: {
  uri: string;
  supabaseUrl: string;
  anonKey: string;
  accessToken: string;
  bucketName: string;
  objectName: string;
  contentType: string;
  fileFactory: (uri: string) => {
    size: number;
    open: () => {
      offset: number | null;
      readBytes: (length: number) => Uint8Array;
      close: () => void;
    };
  };
  fetchImpl?: typeof fetch;
  chunkSize?: number;
  retryDelaysMs?: number[];
  onProgress?: (progress: ProfileMediaUploadProgress) => void;
  sleep?: (milliseconds: number) => Promise<void>;
}): Promise<ProfileMediaUploadResult>;
