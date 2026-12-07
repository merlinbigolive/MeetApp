export interface VideoPlayerSourceTarget {
  currentTime?: number;
  playing?: boolean;
  pause(): void;
  replaceAsync(source: string): Promise<void>;
  seekTo(seconds: number): Promise<void> | void;
  play(): void;
}

export type VideoPlayerSourceRefreshResult =
  | { status: 'replaced' }
  | { status: 'superseded' }
  | { status: 'unchanged' };

export function replaceVideoPlayerSource(
  player: VideoPlayerSourceTarget,
  source: string,
): Promise<VideoPlayerSourceRefreshResult>;
