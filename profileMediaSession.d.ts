import type { resolveProfileMediaPreview } from './profilePersistence';

export type ProfileMediaSessionPreviewResult =
  | { status: 'inactive' | 'no-session' | 'session-changed'; media: null; errorMessage: null }
  | { status: 'resolved'; media: ReturnType<typeof resolveProfileMediaPreview> extends Promise<infer T> ? T['media'] : never; errorMessage: string | null };

export function resolveProfileMediaPreviewForSession(options: {
  client: {
    auth: { getSession: () => Promise<{ data?: { session?: { user?: { id?: string } } | null }; error?: unknown }> };
    storage: { from: (bucket: string) => { createSignedUrl: (path: string, expiresIn: number) => Promise<{ data?: { signedUrl?: string } | null; error?: unknown }> } };
  };
  record: { storage_path: string; media_type: 'image' | 'video'; original_name?: string | null };
  isActive?: () => boolean;
}): Promise<ProfileMediaSessionPreviewResult>;
