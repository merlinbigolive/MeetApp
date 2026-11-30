/**
 * Server-side ranking helper for MEEi's 30-day Live popularity cohort.
 *
 * Inputs must come from trusted, server-verified analytics only. Never pass
 * client-submitted viewer counts, watch time, or engagement values here.
 */
const METRICS = [
  ["avgConcurrentViewers", "concurrentPercentile"],
  ["watchTimeSeconds", "watchTimePercentile"],
  ["engagedUniqueViewers", "engagementPercentile"],
];

function metricValue(candidate, key) {
  const value = Number(candidate[key]);
  if (!Number.isFinite(value) || value < 0) {
    throw new TypeError(`Invalid ${key} for creator ${candidate.userId}`);
  }
  return value;
}

function percentileRanks(candidates, key) {
  const ordered = candidates
    .map((candidate) => ({ userId: candidate.userId, value: metricValue(candidate, key) }))
    .sort((a, b) => a.value - b.value || a.userId.localeCompare(b.userId));

  const ranks = new Map();
  for (let start = 0; start < ordered.length;) {
    let end = start + 1;
    while (end < ordered.length && ordered[end].value === ordered[start].value) end += 1;
    const averageZeroBasedRank = ((start + (end - 1)) / 2);
    const percentile = ordered.length <= 1
      ? 100
      : (averageZeroBasedRank / (ordered.length - 1)) * 100;
    for (let index = start; index < end; index += 1) {
      ranks.set(ordered[index].userId, percentile);
    }
    start = end;
  }
  return ranks;
}

/**
 * Equal-weight average of the three normalized percentile ranks avoids
 * comparing raw units (viewers, seconds, and people) directly.
 * The top ceil(10% of the cohort) qualify; deterministic metric/user ID
 * tie-breakers keep the result stable across repeated calculations.
 */
export function rankLiveCreators(candidates, topPercent = 10) {
  if (!Array.isArray(candidates)) throw new TypeError("candidates must be an array");
  if (!Number.isFinite(topPercent) || topPercent <= 0 || topPercent > 100) {
    throw new RangeError("topPercent must be greater than 0 and at most 100");
  }

  const seen = new Set();
  for (const candidate of candidates) {
    if (!candidate || typeof candidate.userId !== "string" || !candidate.userId.trim()) {
      throw new TypeError("Every creator must have a non-empty userId");
    }
    if (seen.has(candidate.userId)) throw new TypeError(`Duplicate creator: ${candidate.userId}`);
    seen.add(candidate.userId);
    for (const [key] of METRICS) metricValue(candidate, key);
  }

  if (candidates.length === 0) return [];
  const ranks = new Map(METRICS.map(([key, field]) => [field, percentileRanks(candidates, key)]));

  const ranked = candidates.map((candidate) => {
    const concurrentPercentile = ranks.get("concurrentPercentile").get(candidate.userId);
    const watchTimePercentile = ranks.get("watchTimePercentile").get(candidate.userId);
    const engagementPercentile = ranks.get("engagementPercentile").get(candidate.userId);
    return {
      userId: candidate.userId,
      avgConcurrentViewers: metricValue(candidate, "avgConcurrentViewers"),
      watchTimeSeconds: metricValue(candidate, "watchTimeSeconds"),
      engagedUniqueViewers: metricValue(candidate, "engagedUniqueViewers"),
      concurrentPercentile,
      watchTimePercentile,
      engagementPercentile,
      popularityScore: (concurrentPercentile + watchTimePercentile + engagementPercentile) / 3,
    };
  });

  ranked.sort((a, b) =>
    b.popularityScore - a.popularityScore ||
    b.avgConcurrentViewers - a.avgConcurrentViewers ||
    b.watchTimeSeconds - a.watchTimeSeconds ||
    b.engagedUniqueViewers - a.engagedUniqueViewers ||
    a.userId.localeCompare(b.userId)
  );

  const qualifiedCount = Math.ceil(ranked.length * topPercent / 100);
  return ranked.map((creator, index) => ({
    ...creator,
    rank: index + 1,
    isPopular: index < qualifiedCount,
  }));
}
