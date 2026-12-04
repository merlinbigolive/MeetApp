const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const edge = readFileSync(join(root, 'supabase', 'functions', 'games-matchmaking', 'index.ts'), 'utf8');
const sql = readFileSync(join(root, 'supabase_games_multiplayer_draft.sql'), 'utf8');
const config = readFileSync(join(root, 'supabase', 'config.toml'), 'utf8');
const source = edge;
const chatEdge = readFileSync(join(root, 'supabase', 'functions', 'games-chat', 'index.ts'), 'utf8');

test('matchmaking Edge Function authenticates with Supabase Auth and derives caller identity from verified JWT', () => {
  assert.match(edge, /Authorization.*Bearer/i);
  assert.match(edge, /auth\.getUser\(jwt\)/);
  assert.match(edge, /const userId = authData\.user\.id/);
  assert.doesNotMatch(edge, /body\.user_id|body\.userId|body\.actor_id/i);
});

test('matchmaking selection is constrained to the requesting player and never returns private gender data', () => {
  assert.match(edge, /requiredUserId:\s*userId/);
  assert.match(edge, /p_required_user_id:\s*userId/);
  assert.match(sql, /p_required_user_id uuid default null/);
  assert.match(sql, /required\.user_id = p_required_user_id/);
  assert.match(sql, /limit \(p_limit - 1\)/);
  assert.match(edge, /recentOpponentCounts:\s*row\.recent_opponent_counts/);
  assert.doesNotMatch(edge, /return json\(\{[^}]*\b(matching_gender|recent_opponent_counts)\s*:/i);
});

test('private matchmaking RPCs are service-role-only and serialize player assignment', () => {
  for (const functionName of [
    'games_set_matchmaking_profile',
    'games_queue_join',
    'games_queue_leave',
    'games_matchmaking_candidates',
    'games_get_my_active_room',
    'games_create_match_from_queue',
    'games_send_chat_message',
    'games_list_chat_messages',
  ]) {
    assert.match(sql, new RegExp('revoke all on function public\\.' + functionName + '\\(', 'i'));
    assert.match(sql, new RegExp('grant execute on function public\\.' + functionName + '\\([\\s\\S]*?to service_role', 'i'));
  }
  assert.match(sql, /pg_advisory_xact_lock\(hashtextextended\(p_user_id::text, 0\)\)/i);
  assert.match(sql, /One or more players are no longer waiting/i);
});

test('fallback timeout is explicitly configured and JWT verification is handled by the Edge Function', () => {
  assert.match(edge, /GAMES_MATCHMAKING_FALLBACK_MS/);
  assert.match(edge, /temporarily unavailable/i);
  assert.match(config, /\[functions\.games-matchmaking\]\s+verify_jwt = true/i);
});

test('game chat verifies membership server-side and derives sender username from profiles', () => {
  assert.match(chatEdge, /auth\.getUser\(jwt\)/);
  assert.match(chatEdge, /p_user_id:\s*userId/);
  assert.match(chatEdge, /p_body:\s*message/);
  assert.doesNotMatch(chatEdge, /body\.username|body\.sender_username|body\.user_id/i);
  assert.match(sql, /Only active room members can send game chat/i);
  assert.match(sql, /Only room members can read game chat/i);
  assert.match(sql, /select p\.username into v_username/i);
  assert.match(sql, /Game chat rate limit exceeded/i);
  assert.match(sql, /char_length\(btrim\(p_body\)\) > 300/i);
  assert.match(config, /\[functions\.games-chat\]\s+verify_jwt = true/i);
});


test('matchmaking preference lookup and writes are private, authenticated, and user-scoped', () => {
  assert.match(source, /action === "get_preferences"/);
  assert.match(source, /games_get_my_matchmaking_profile/);
  assert.match(source, /p_user_id: userId/);
  assert.match(source, /action === "set_preferences"/);
  assert.match(source, /auth\.getUser\(jwt\)/);
  assert.match(sql, /create or replace function public\.games_get_my_matchmaking_profile/);
  assert.match(sql, /revoke all on function public\.games_get_my_matchmaking_profile\(uuid\) from public, anon, authenticated/i);
});

test('a player cannot hold waiting tickets in both Ludo and Chess queues', () => {
  const queueJoin = sql.slice(
    sql.indexOf('create or replace function public.games_queue_join'),
    sql.indexOf('create or replace function public.games_queue_leave'),
  );
  assert.match(queueJoin, /q\.user_id = p_user_id[\s\S]*q\.status = 'waiting'[\s\S]*q\.game_type <> p_game_type/i);
  assert.match(edge, /already queued for or playing another game/i);
});


test('matchmaking fairness fallback defaults to the approved 30-second wait without a secret', () => {
  assert.match(edge, /GAMES_MATCHMAKING_FALLBACK_MS["']\)\s*\?\?\s*["']30000["']/);
  assert.match(edge, /Number\.isSafeInteger\(value\) && value >= 0/);
});
