export type ProfileVideoRecoveryResult =
  | { status: 'inactive' | 'no-session' | 'owner-mismatch' | 'unchanged' | 'refreshed' };

export function recoverProfileVideoSourceOnError(options: {
  client: {
    auth: { getSession: () => Promise<{ data?: { session?: { user?: { id?: string } } | null }; error?: unknown }> };
    storage: { from: (bucket: string) => { createSignedUrl: (path: string, expiresIn: number) => Promise<{ data?: { signedUrl?: string } | null; error?: unknown }> } };
  };
  player: { play: () => void };
  storagePath: string;
  uri: string;
  shouldResumeAfterRecovery?: boolean;
  isActive?: () => boolean;
  replaceSource?: (player: any, source: string) => Promise<unknown>;
}): Promise<ProfileVideoRecoveryResult>;
