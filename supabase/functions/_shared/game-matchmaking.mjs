const VALID_GENDERS = new Set(["male", "female", "undisclosed"]);

function normalizeCandidate(candidate) {
  if (!candidate || typeof candidate.userId !== "string" || !candidate.userId.trim()) {
    throw new TypeError("Every matchmaking candidate needs a userId.");
  }
  const optedIn = candidate.optedIn === true;
  const gender = VALID_GENDERS.has(candidate.gender) ? candidate.gender : "undisclosed";
  const matchingGender = optedIn ? gender : "undisclosed";
  const queuedAtMs = Number.isFinite(candidate.queuedAtMs) ? candidate.queuedAtMs : 0;
  const recentOpponentCounts = candidate.recentOpponentCounts && typeof candidate.recentOpponentCounts === "object"
    ? candidate.recentOpponentCounts
    : {};
  return { userId: candidate.userId, gender: matchingGender, queuedAtMs, recentOpponentCounts };
}

function combinations(items, size) {
  const output = [];
  const chosen = [];
  function visit(start) {
    if (chosen.length === size) {
      output.push([...chosen]);
      return;
    }
    for (let index = start; index <= items.length - (size - chosen.length); index += 1) {
      chosen.push(items[index]);
      visit(index + 1);
      chosen.pop();
    }
  }
  visit(0);
  return output;
}

function scoreGroup(group, gameType, nowMs, fallbackMode) {
  let males = 0;
  let females = 0;
  let known = 0;
  let repeatPenalty = 0;
  let totalWaitMs = 0;

  for (const player of group) {
    if (player.gender === "male") males += 1;
    if (player.gender === "female") females += 1;
    if (player.gender === "male" || player.gender === "female") known += 1;
    totalWaitMs += Math.max(0, nowMs - player.queuedAtMs);
  }

  for (let left = 0; left < group.length; left += 1) {
    for (let right = left + 1; right < group.length; right += 1) {
      const a = group[left];
      const b = group[right];
      // Repeat history is independent of gender disclosure and opt-in status.
      // Avoid recent opponents for every pair whenever the other score dimensions allow it.
      const pairCountFromA = Number(a.recentOpponentCounts[b.userId] ?? 0);
      const pairCountFromB = Number(b.recentOpponentCounts[a.userId] ?? 0);
      const pairCount = Math.max(
        Number.isFinite(pairCountFromA) ? pairCountFromA : 0,
        Number.isFinite(pairCountFromB) ? pairCountFromB : 0,
      );
      repeatPenalty += pairCount > 0 ? pairCount : 0;
    }
  }

  // Unknown/opted-out members remain eligible and do not count as either gender.
  // Ludo targets an even split among the voluntarily disclosed members.
  const balancePenalty = gameType === "chess"
    ? (known === 2 && males === 1 && females === 1 ? 0 : known < 2 ? 1 : 2)
    : known === 4 && males === 2 && females === 2
      ? 0
      : known === 4
        ? 10 + Math.abs(males - females)
        : known === 3
          ? 20 + Math.abs(males - females)
          : known === 2
            ? 30 + Math.abs(males - females)
            : known === 1 ? 40 : 50;

  const oldestWaitMs = Math.max(...group.map((player) => Math.max(0, nowMs - player.queuedAtMs)));
  // Before timeout: prefer balance, then avoid repeats, then respect queue age.
  // Once the oldest eligible ticket expires, use the same fallback ordering for
  // every candidate group so tuple dimensions are never compared inconsistently.
  const tuple = fallbackMode
    ? [-oldestWaitMs, -totalWaitMs, balancePenalty, repeatPenalty]
    : [balancePenalty, repeatPenalty, -oldestWaitMs, -totalWaitMs];

  return { tuple, fallback: fallbackMode, balancePenalty, repeatPenalty, oldestWaitMs };
}

function compareScores(a, b) {
  for (let index = 0; index < a.tuple.length; index += 1) {
    if (a.tuple[index] !== b.tuple[index]) return a.tuple[index] - b.tuple[index];
  }
  return a.key.localeCompare(b.key);
}

/**
 * Pure candidate-group selector. Call it only after the database transaction
 * has locked/claimed the queue rows; this helper does not provide concurrency
 * control or establish identity/eligibility.
 *
 * @param {{gameType:"ludo"|"chess", candidates:Array, requiredUserId?:string, nowMs:number, fallbackAfterMs:number}} input
 * @returns {{userIds:string[], usedFallback:boolean, balancePenalty:number, repeatPenalty:number}|null}
 */
export function selectFairMatch(input) {
  const { gameType, candidates, nowMs, fallbackAfterMs, requiredUserId } = input ?? {};
  if (gameType !== "ludo" && gameType !== "chess") throw new TypeError("Unsupported game type.");
  if (!Array.isArray(candidates)) throw new TypeError("Candidates must be an array.");
  if (!Number.isFinite(nowMs) || !Number.isFinite(fallbackAfterMs) || fallbackAfterMs < 0) {
    throw new TypeError("Valid nowMs and fallbackAfterMs values are required.");
  }

  const required = gameType === "ludo" ? 4 : 2;
  const normalized = candidates.map(normalizeCandidate);
  const unique = new Map(normalized.map((candidate) => [candidate.userId, candidate]));
  const pool = [...unique.values()].sort((a, b) => a.queuedAtMs - b.queuedAtMs || a.userId.localeCompare(b.userId));
  if (pool.length < required) return null;
  if (pool.length > 16) throw new RangeError("Pass at most 16 locked candidates per selection.");
  if (requiredUserId !== undefined && (typeof requiredUserId !== "string" || !unique.has(requiredUserId))) {
    return null;
  }

  const fallbackMode = pool.some((player) => nowMs - player.queuedAtMs >= fallbackAfterMs);
  const eligibleGroups = combinations(pool, required).filter((group) =>
    requiredUserId === undefined || group.some((player) => player.userId === requiredUserId)
  );
  if (eligibleGroups.length === 0) return null;
  const ranked = eligibleGroups.map((group) => {
    const score = scoreGroup(group, gameType, nowMs, fallbackMode);
    return { ...score, key: group.map((player) => player.userId).sort().join("|"), group };
  }).sort(compareScores);

  const best = ranked[0];
  return {
    userIds: best.group.map((player) => player.userId),
    usedFallback: best.fallback,
    balancePenalty: best.balancePenalty,
    repeatPenalty: best.repeatPenalty,
  };
}
