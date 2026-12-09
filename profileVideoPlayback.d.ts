export interface ProfileVideoPlayerLike {
  pause: () => void;
}

export function claimProfileVideoPlayback(player: ProfileVideoPlayerLike): void;
export function releaseProfileVideoPlayback(player: ProfileVideoPlayerLike): void;
export function clearProfileVideoPlaybackClaim(player: ProfileVideoPlayerLike): void;
