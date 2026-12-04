import test from "node:test";
import assert from "node:assert/strict";
import { applyLudoAction, createLudoState, getLudoLegalMoves } from "../supabase/functions/_shared/game-ludo.mjs";

const players = ["p1", "p2", "p3", "p4"].map((userId, index) => ({ userId, username: "player" + (index + 1) }));
const fixed = value => () => value;

test("Ludo state requires exactly four distinct seats and initializes four tokens per player", () => {
  assert.throws(() => createLudoState(players.slice(0, 3)), /exactly four/i);
  assert.throws(() => createLudoState([players[0], players[1], players[2], { ...players[0] }]), /distinct/i);
  const state = createLudoState(players);
  assert.equal(state.players.length, 4);
  assert.deepEqual(state.players.map(player => player.tokens), [[-1,-1,-1,-1],[-1,-1,-1,-1],[-1,-1,-1,-1],[-1,-1,-1,-1]]);
});

test("only a six can release a token from home and a six grants another turn", () => {
  const state = createLudoState(players);
  const rolled = applyLudoAction(state, "p1", { type: "roll" }, fixed(0));
  assert.deepEqual(rolled.result.legalMoves, []);
  assert.equal(rolled.state.turn, 1);

  const sixState = createLudoState(players);
  const next = applyLudoAction(sixState, "p1", { type: "roll" }, fixed(5));
  assert.equal(next.state.dice, 6);
  assert.deepEqual(getLudoLegalMoves(next.state), [0,1,2,3]);
  assert.deepEqual(next.state.legalMoves, [0,1,2,3]);
  const moved = applyLudoAction(next.state, "p1", { type: "move", tokenIndex: 0 });
  assert.equal(moved.state.players[0].tokens[0], 0);
  assert.deepEqual(moved.state.legalMoves, []);
  assert.equal(moved.state.turn, 0);
});

test("rejects out-of-turn actions, invalid token indexes, and moves beyond home", () => {
  const state = createLudoState(players);
  assert.throws(() => applyLudoAction(state, "p2", { type: "roll" }, fixed(5)), /not your turn/i);
  const rolled = applyLudoAction(state, "p1", { type: "roll" }, fixed(5));
  assert.throws(() => applyLudoAction(rolled.state, "p1", { type: "move", tokenIndex: 9 }), /invalid Ludo action/i);
  const overshoot = createLudoState(players);
  overshoot.players[0].tokens[0] = 56;
  overshoot.dice = 2;
  assert.deepEqual(getLudoLegalMoves(overshoot), []);
});

test("malformed token progress is never exposed as a legal move", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = undefined;
  state.dice = 6;
  assert.equal(getLudoLegalMoves(state).includes(0), false);
});

test("three consecutive sixes skip the player's turn", () => {
  const state = createLudoState(players);
  state.consecutiveSixes = 2;
  const result = applyLudoAction(state, "p1", { type: "roll" }, fixed(5));
  assert.equal(result.result.dice, 6);
  assert.equal(result.result.skipped, true);
  assert.equal(result.state.turn, 1);
  assert.equal(result.state.dice, null);
});

test("captures an opponent on an unsafe square and keeps the turn", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = 0;
  state.players[1].tokens[0] = 40;
  state.dice = 1;
  const result = applyLudoAction(state, "p1", { type: "move", tokenIndex: 0 });
  assert.equal(result.result.captured, true);
  assert.equal(result.state.players[0].tokens[0], 1);
  assert.equal(result.state.players[1].tokens[0], -1);
  assert.equal(result.state.turn, 0);
});


test("a two-token opponent blockade prevents landing and is never mass-captured", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = 0;
  state.players[1].tokens[0] = 42; // Seat 2 global square 3.
  state.players[1].tokens[1] = 42;
  state.dice = 3;
  assert.deepEqual(getLudoLegalMoves(state), []);
  assert.throws(
    () => applyLudoAction(state, "p1", { type: "move", tokenIndex: 0 }),
    /cannot move/i,
  );
  assert.deepEqual(state.players[1].tokens.slice(0, 2), [42, 42]);
});

test("a token cannot pass through an opponent blockade", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = 0;
  state.players[1].tokens[0] = 41; // Two tokens block global square 2.
  state.players[1].tokens[1] = 41;
  state.dice = 4;
  assert.deepEqual(getLudoLegalMoves(state), []);
});

test("a player cannot pass through their own two-token blockade", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = 0;
  state.players[0].tokens[1] = 2;
  state.players[0].tokens[2] = 2;
  state.dice = 3;
  assert.equal(getLudoLegalMoves(state).includes(0), false);
});

test("a second own token may form a blockade, but a third cannot join it", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = 0;
  state.players[0].tokens[1] = 1;
  state.dice = 1;
  const stacked = applyLudoAction(state, "p1", { type: "move", tokenIndex: 0 });
  assert.deepEqual(stacked.state.players[0].tokens.slice(0, 2), [1, 1]);

  stacked.state.players[0].tokens[2] = 0;
  stacked.state.turn = 0;
  stacked.state.dice = 1;
  assert.equal(getLudoLegalMoves(stacked.state).includes(2), false);
});

test("a single opponent token on a safe square is not captured", () => {
  const state = createLudoState(players);
  state.players[0].tokens[0] = 7;
  state.players[1].tokens[0] = 47; // Both resolve to safe global square 8.
  state.dice = 1;
  const result = applyLudoAction(state, "p1", { type: "move", tokenIndex: 0 });
  assert.equal(result.result.captured, false);
  assert.equal(result.state.players[1].tokens[0], 47);
});

test("a token must finish exactly and the fourth finished token wins", () => {
  const state = createLudoState(players);
  state.players[0].tokens = [56, 57, 57, 57];
  state.dice = 1;
  const result = applyLudoAction(state, "p1", { type: "move", tokenIndex: 0 });
  assert.equal(result.result.won, true);
  assert.equal(result.state.players[0].tokens.every(progress => progress === 57), true);
  assert.equal(result.state.winnerUserId, "p1");
  assert.equal(result.state.status, "completed");
});

test("rejects actions after the game is complete", () => {
  const state = createLudoState(players);
  state.status = "completed";
  assert.throws(() => applyLudoAction(state, "p1", { type: "roll" }), /not active/i);
});
