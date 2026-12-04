export type GameType = "ludo" | "chess";
export type MatchmakingCandidate = {
  userId: string;
  gender?: "male" | "female" | "undisclosed";
  optedIn?: boolean;
  queuedAtMs?: number;
  recentOpponentCounts?: Record<string, number>;
};
export type FairMatchResult = {
  userIds: string[];
  usedFallback: boolean;
  balancePenalty: number;
  repeatPenalty: number;
};
export function selectFairMatch(input: {
  gameType: GameType;
  candidates: MatchmakingCandidate[];
  requiredUserId?: string;
  nowMs: number;
  fallbackAfterMs: number;
}): FairMatchResult | null;
