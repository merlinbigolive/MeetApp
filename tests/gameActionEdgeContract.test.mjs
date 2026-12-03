import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync(new URL("../supabase/functions/games-action/index.ts", import.meta.url), "utf8");
const sql = readFileSync(new URL("../supabase_games_multiplayer_runtime_draft.sql", import.meta.url), "utf8");
const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");

test("game action verifies the Supabase JWT and derives identity from the verified user", () => {
  assert.match(edge, /auth\.getUser\(jwt\)/);
  assert.match(edge, /const userId = authData\.user\.id/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(edge, /body\.user_id|body\.username/);
});

test("Chess moves are validated by chess.js on the server, not accepted as client board state", () => {
  assert.match(edge, /npm:chess\.js/);
  assert.match(edge, /chess\.move\(/);
  assert.match(edge, /chess\.isGameOver\(\)/);
  assert.match(edge, /That is not a legal chess move/);
  assert.doesNotMatch(edge, /body\.fen|body\.state/);
});

test("Ludo actions use the server rules module and server-side random dice", () => {
  assert.match(edge, /applyLudoAction/);
  assert.match(readFileSync(new URL("../supabase/functions/_shared/game-ludo.mjs", import.meta.url), "utf8"), /crypto\.getRandomValues/);
  assert.match(edge, /token_index/);
});

test("room state updates use expected-version locking and append-only move records", () => {
  assert.match(sql, /for update/i);
  assert.match(sql, /state_version <> p_expected_version/i);
  assert.match(sql, /insert into private\.game_moves/i);
  assert.match(sql, /revoke all on function public\.games_apply_action[\s\S]*from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.games_apply_action[\s\S]*to service_role/i);
});

test("the games action endpoint explicitly verifies its bearer token", () => {
  assert.match(config, /\[functions\.games-action\]\s+verify_jwt = false/);
  assert.match(edge, /auth\.getUser\(jwt\)/);
});

test("successful moves return a refreshed canonical room snapshot with player seats", () => {
  assert.match(edge, /const updatedRoom = await readRoom\(admin, userId, body\.room_id\)/);
  assert.match(edge, /return json\(\{ ok: true, room: updatedRoom \}\)/);
});
