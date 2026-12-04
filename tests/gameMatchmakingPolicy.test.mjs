import test from "node:test";
import assert from "node:assert/strict";
import { selectFairMatch } from "../supabase/functions/_shared/game-matchmaking.mjs";

const NOW = 1_000_000;
const player = (userId, gender, queuedAtMs = NOW - 1_000, recentOpponentCounts = {}) => ({
  userId, gender, optedIn: gender !== "undisclosed", queuedAtMs, recentOpponentCounts,
});

test("Chess prefers an opted-in mixed-gender pair when both are available", () => {
  const result = selectFairMatch({
    gameType: "chess", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [player("m1", "male"), player("m2", "male"), player("f1", "female")],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["m1", "f1"]));
  assert.equal(result.balancePenalty, 0);
});

test("Chess avoids repeating the same male opponent when another male is waiting", () => {
  const result = selectFairMatch({
    gameType: "chess", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      player("m1", "male", NOW - 1_000, { m2: 3 }),
      player("m2", "male"),
      player("m3", "male"),
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["m1", "m3"]));
  assert.equal(result.repeatPenalty, 0);
});

test("Ludo prefers a 2 male + 2 female group when available", () => {
  const result = selectFairMatch({
    gameType: "ludo", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      player("m1", "male"), player("m2", "male"),
      player("f1", "female"), player("f2", "female"),
      player("m3", "male"),
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["m1", "m2", "f1", "f2"]));
  assert.equal(result.balancePenalty, 0);
});

test("Undisclosed and opted-out users remain eligible", () => {
  const result = selectFairMatch({
    gameType: "chess", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      player("m1", "male"),
      { userId: "u1", gender: "female", optedIn: false, queuedAtMs: NOW - 1_000 },
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["m1", "u1"]));
});

test("Timeout fallback prioritizes the oldest waiting group over gender balance", () => {
  const result = selectFairMatch({
    gameType: "chess", nowMs: NOW, fallbackAfterMs: 30_000,
    candidates: [
      player("old-m", "male", NOW - 60_000),
      player("old-m2", "male", NOW - 55_000),
      player("new-f", "female", NOW - 500),
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["old-m", "old-m2"]));
  assert.equal(result.usedFallback, true);
});



test("Ludo prefers an exact 2+2 disclosed balance over a group with unknown genders", () => {
  const result = selectFairMatch({
    gameType: "ludo", requiredUserId: "m1", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      player("m1", "male"), player("m2", "male"),
      player("f1", "female"), player("f2", "female"),
      { userId: "u1", gender: "male", optedIn: false, queuedAtMs: NOW - 5_000 },
      { userId: "u2", gender: "undisclosed", optedIn: true, queuedAtMs: NOW - 5_000 },
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["m1", "m2", "f1", "f2"]));
  assert.equal(result.balancePenalty, 0);
});

test("A match selected for a caller always includes that caller", () => {
  const result = selectFairMatch({
    gameType: "chess", requiredUserId: "m2", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [player("m1", "male"), player("f1", "female"), player("m2", "male")],
  });
  assert.ok(result.userIds.includes("m2"));
  assert.deepEqual(new Set(result.userIds), new Set(["m2", "f1"]));
});

test("Returns null when the required caller is not in the candidate pool", () => {
  const result = selectFairMatch({
    gameType: "ludo", requiredUserId: "missing", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      player("m1", "male"), player("m2", "male"),
      player("f1", "female"), player("f2", "female"),
    ],
  });
  assert.equal(result, null);
});


test("Chess avoids a repeated opponent even when the pair disclosed different genders", () => {
  const result = selectFairMatch({
    gameType: "chess", requiredUserId: "m1", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      player("m1", "male", NOW - 1_000, { f1: 3 }),
      player("f1", "female"),
      player("f2", "female"),
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["m1", "f2"]));
  assert.equal(result.repeatPenalty, 0);
});

test("Chess avoids a repeated opponent when both players keep gender undisclosed", () => {
  const result = selectFairMatch({
    gameType: "chess", requiredUserId: "u1", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [
      { userId: "u1", gender: "undisclosed", optedIn: false, queuedAtMs: NOW - 1_000, recentOpponentCounts: { u2: 2 } },
      { userId: "u2", gender: "undisclosed", optedIn: false, queuedAtMs: NOW - 1_000 },
      { userId: "u3", gender: "undisclosed", optedIn: false, queuedAtMs: NOW - 1_000 },
    ],
  });
  assert.deepEqual(new Set(result.userIds), new Set(["u1", "u3"]));
  assert.equal(result.repeatPenalty, 0);
});

test("Returns null when fewer than the required players are queued", () => {
  assert.equal(selectFairMatch({
    gameType: "ludo", nowMs: NOW, fallbackAfterMs: 60_000,
    candidates: [player("m1", "male"), player("f1", "female"), player("u1", "undisclosed")],
  }), null);
});
