import test from "node:test";
import assert from "node:assert/strict";
import { applyLudoAction, createLudoState, getLudoLegalMoves } from "../supabase/functions/_shared/game-ludo.mjs";

const players = ["p1", "p2", "p3", "p4"].map((userId, index) => ({ userId, username: "player" + (index + 1) }));
const fixed = value => () => value;

test("Ludo state requires exactly four distinct seats and initializes four tokens per player", () => {
  assert.throws(() => createLudoState(players.slice(0, 3)), /exactly four/i);
  const state = createLudoState(players);
  assert.equal(state.players.length, 4);
  assert.deepEqual(state.players.map(player => player.tokens), [[-1,-1,-1,-1],[-1,-1,-1,-1],[-1,-1,-1,-1],[-1,-1,-1,-1]]);
});

test("only a six can release a token from home and a six grants another turn", () => {
  const state = createLudoState(players);
  const rolled = applyLudoAction(state, "p1", { type: "roll" }, fixed(5));
  assert.deepEqual(rolled.result.legalMoves, []);
  assert.equal(rolled.state.turn, 1);

  const sixState = createLudoState(players);
  const six = applyLudoAction(sixState, "p1", { type: "roll" }, fixed(5));
  assert.deepEqual(six.result.legalMoves, []);
  const next = applyLudoAction(sixState, "p1", { type: "roll" }, fixed(5));
  assert.equal(next.state.dice, 6);
  assert.deepEqual(getLudoLegalMoves(next.state), [0,1,2,3]);
  const moved = applyLudoAction(next.state, "p1", { type: "move", tokenIndex: 0 });
  assert.equal(moved.state.players[0].tokens[0], 0);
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

test("rejects actions after the game is complete", () => {
  const state = createLudoState(players);
  state.status = "completed";
  assert.throws(() => applyLudoAction(state, "p1", { type: "roll" }), /not active/i);
});
