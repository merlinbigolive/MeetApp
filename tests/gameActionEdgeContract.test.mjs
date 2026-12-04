import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const edge = readFileSync(new URL("../supabase/functions/games-action/index.ts", import.meta.url), "utf8");
const sql = readFileSync(new URL("../supabase_games_multiplayer_runtime_draft.sql", import.meta.url), "utf8");
const matchmakingSql = readFileSync(new URL("../supabase_games_multiplayer_draft.sql", import.meta.url), "utf8");
const chessEngine = readFileSync(new URL("../supabase/functions/_shared/game-chess.ts", import.meta.url), "utf8");
const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");
const roomUi = readFileSync(new URL("../GamesMultiplayerRoom.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");

test("game action verifies the Supabase JWT and derives identity from the verified user", () => {
  assert.match(edge, /auth\.getUser\(jwt\)/);
  assert.match(edge, /const userId = authData\.user\.id/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(edge, /body\.user_id|body\.username/);
});

test("Chess moves are validated by the shared chess.js engine, not accepted as client board state", () => {
  assert.ok(chessEngine.includes("npm:chess.js@1.4.0"));
  assert.ok(chessEngine.includes("chess.move("));
  assert.ok(chessEngine.includes("chess.isGameOver()"));
  assert.ok(chessEngine.includes("That is not a legal chess move"));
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



test("Games page is wired into the existing app navigation and room modal", () => {
  assert.match(app, /import GamesScreen from '\.\/GamesScreen'/);
  assert.match(app, /import GamesMultiplayerRoom from '\.\/GamesMultiplayerRoom'/);
  assert.match(app, /tab === 'Games' \? <GamesScreen/);
  assert.match(app, /'Live','Games'/);
  assert.match(app, /<GamesMultiplayerRoom game=\{activeGame\}/);
});

test("Ludo token controls use server-computed legal moves", () => {
  assert.match(roomUi, /state\.legalMoves\.includes\(token\)/);
  assert.match(roomUi, /legalMoves\)\s*\|\|\s*!state\.legalMoves\.includes/);
});

test("Chess UI distinguishes piece colours and offers all four promotion choices", () => {
  assert.match(roomUi, /WHITE_CHESS_PIECES/);
  assert.match(roomUi, /promotionMove/);
  assert.match(roomUi, /value: "q".*value: "r".*value: "b".*value: "n"/s);
});

test("Games chat exposes only the approved quick-reaction emoji set", () => {
  assert.match(roomUi, /GAME_CHAT_EMOJIS = \["😁", "😍", "🥳", "🤪", "😡", "🤬", "🧐", "👋"\]/);
});

test("matchmaking retries cannot overlap queue cancellation", () => {
  assert.match(roomUi, /joiningRef\.current/);
  assert.match(roomUi, /cancelRequestedRef\.current/);
  assert.match(roomUi, /Never race a queue cancellation/);
});


test("Games chat rate limiting is serialized per sender before counting messages", () => {
  const lock = matchmakingSql.indexOf("pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':game-chat', 0))");
  const count = matchmakingSql.indexOf("select count(*)::integer into v_recent_count", lock);
  const window = matchmakingSql.indexOf("interval '10 seconds'", count);
  const limit = matchmakingSql.indexOf("if v_recent_count >= 5", window);
  assert.ok(lock >= 0 && count > lock && window > count && limit > window);
});

test("the games action endpoint explicitly verifies its bearer token", () => {
  assert.match(config, /\[functions\.games-action\]\s+verify_jwt = true/);
  assert.match(edge, /auth\.getUser\(jwt\)/);
});


test("game updates use private Realtime channels and do not expose wildcard CORS", () => {
  assert.match(edge, /channel\(\x60game-room:\$\{body\.room_id\}\x60, \{ config: \{ private: true \} \}\)/);
  assert.doesNotMatch(edge, /Access-Control-Allow-Origin["']\s*:\s*["']\*["']/);
  assert.match(edge, /getGameCorsHeaders\(Deno\.env\.get\(["']GAMES_ALLOWED_ORIGIN["']\)/);
});


test("Games screen exposes opt-in birthday and private matchmaking preference settings", () => {
  assert.match(readFileSync(new URL("../GamesScreen.tsx", import.meta.url), "utf8"), /GamesBirthdaySettings/);
  assert.match(readFileSync(new URL("../GamesScreen.tsx", import.meta.url), "utf8"), /GamesMatchmakingSettings/);
  assert.match(readFileSync(new URL("../GamesScreen.tsx", import.meta.url), "utf8"), /setBirthdaySettingsVisible\(true\)/);
  assert.match(readFileSync(new URL("../GamesScreen.tsx", import.meta.url), "utf8"), /setMatchmakingSettingsVisible\(true\)/);
  assert.doesNotMatch(readFileSync(new URL("../GamesScreen.tsx", import.meta.url), "utf8"), /Coming soon/);
});


test("Games preference panels call only the authenticated user-scoped settings actions", () => {
  const birthdaySettings = readFileSync(new URL("../GamesBirthdaySettings.tsx", import.meta.url), "utf8");
  const matchmakingSettings = readFileSync(new URL("../GamesMatchmakingSettings.tsx", import.meta.url), "utf8");
  assert.match(birthdaySettings, /action: 'get_birthday_settings'/);
  assert.match(birthdaySettings, /action: 'set_birthday'/);
  assert.match(birthdaySettings, /opted_in: optedIn/);
  assert.match(birthdaySettings, /resolvedOptions\(\)\.timeZone/);
  assert.match(matchmakingSettings, /action: "get_preferences"/);
  assert.match(matchmakingSettings, /action: "set_preferences"/);
  assert.match(matchmakingSettings, /gender_matchmaking_opt_in: optedIn/);
  assert.doesNotMatch(birthdaySettings + matchmakingSettings, /p_user_id|user_id:/);
});


test("game action endpoint releases its private Realtime channel after each notification", () => {
  assert.match(edge, /const updateChannel = admin\.channel/);
  assert.match(edge, /finally \{[\s\S]*admin\.removeChannel\(updateChannel\)/);
});


test("Games ticker respects reduced-motion accessibility settings and exposes readable text", () => {
  const ticker = readFileSync(new URL("../GamesAnnouncementMarquee.tsx", import.meta.url), "utf8");
  assert.match(ticker, /AccessibilityInfo\.isReduceMotionEnabled/);
  assert.match(ticker, /reduceMotionChanged/);
  assert.match(ticker, /if \(reduceMotion\) return/);
  assert.match(ticker, /accessible accessibilityLabel=\{line\}/);
});


test("Games admin marquee remains fail-closed until protected role assignments are implemented", () => {
  const marqueeEdge = readFileSync(new URL("../supabase/functions/games-marquee/index.ts", import.meta.url), "utf8");
  const marqueeSql = readFileSync(new URL("../supabase_games_marquee_draft.sql", import.meta.url), "utf8");
  assert.match(marqueeEdge, /const isAdmin = \(_user: \{ app_metadata\?: Record<string, unknown> \}\) => false/);
  assert.match(marqueeEdge, /if \(!isAdmin\(authData\.user\)\) return json\(\{ error: "Admin access required\." \}, 403\)/);
  assert.match(marqueeSql, /and false \/\* FAIL CLOSED: wire protected private\.verification_admin_assignments/);
  assert.match(marqueeSql, /revoke all on function public\.games_marquee_admin_upsert[\s\S]*from public, anon, authenticated/);
});

test("Birthday and matchmaking preference RPCs are service-role-only", () => {
  const marqueeSql = readFileSync(new URL("../supabase_games_marquee_draft.sql", import.meta.url), "utf8");
  assert.match(marqueeSql, /revoke all on function public\.games_marquee_get_my_birthday\(uuid\) from public, anon, authenticated/);
  assert.match(marqueeSql, /grant execute on function public\.games_marquee_get_my_birthday\(uuid\) to service_role/);
  assert.match(marqueeSql, /revoke all on function public\.games_marquee_set_my_birthday\(uuid, smallint, smallint, boolean, text\) from public, anon, authenticated/);
  assert.match(marqueeSql, /grant execute on function public\.games_marquee_set_my_birthday\(uuid, smallint, smallint, boolean, text\) to service_role/);
  assert.match(matchmakingSql, /revoke all on function public\.games_get_my_matchmaking_profile\(uuid\) from public, anon, authenticated/);
  assert.match(matchmakingSql, /grant execute on function public\.games_get_my_matchmaking_profile\(uuid\) to service_role/);
  assert.match(matchmakingSql, /revoke all on function public\.games_set_matchmaking_profile\(uuid, text, boolean\) from public, anon, authenticated/);
  assert.match(matchmakingSql, /grant execute on function public\.games_set_matchmaking_profile\(uuid, text, boolean\) to service_role/);
});
