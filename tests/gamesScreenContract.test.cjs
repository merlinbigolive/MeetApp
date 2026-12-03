const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const screen = readFileSync(join(root, 'GamesScreen.tsx'), 'utf8');
const room = readFileSync(join(root, 'GamesMultiplayerRoom.tsx'), 'utf8');
const action = readFileSync(join(root, 'supabase/functions/games-action/index.ts'), 'utf8');
const matchmaking = readFileSync(join(root, 'supabase/functions/games-matchmaking/index.ts'), 'utf8');

test('Games page keeps the approved upper-left MEEi Games heading and only Ludo and Chess cards', () => {
  assert.match(screen, /<Text style=\{styles\.title\}><Text style=\{styles\.brandWord\}>MEEi<\/Text> Games<\/Text>/);
  assert.match(screen, /setActiveGame\('Ludo'\)/);
  assert.match(screen, /setActiveGame\('Chess'\)/);
  assert.doesNotMatch(screen, /PLAY TOGETHER|Choose a game and invite your friends\./);
});

test('Ludo and Chess remain free, fixed-size multiplayer games with text-only chat', () => {
  assert.match(screen, /4 PLAYERS/);
  assert.match(screen, /2 PLAYERS/);
  assert.match(screen, /FREE TO PLAY/);
  assert.match(room, /TEXT ONLY/);
  assert.match(room, /games-chat/);
  assert.match(room, /GAME_CHAT_EMOJIS = \["😁", "😍", "🥳", "🤪", "😡", "🤬", "🧐", "👋"\]/);
  assert.match(room, /Open emoji picker/);
  assert.match(room, /addChatEmoji/);
  assert.doesNotMatch(room, /voice chat|voice call|audio call|microphone/i);
});

test('game actions are authenticated and the server validates Ludo and Chess moves', () => {
  assert.match(action, /auth\.getUser\(jwt\)/);
  assert.match(action, /applyLudoAction/);
  assert.match(action, /chess\.move\(/);
  assert.match(action, /games_apply_action/);
  assert.match(matchmaking, /games_create_match_from_queue/);
});

test('Chess UI supports all four promotion choices and selects only the current player pieces', () => {
  assert.match(room, /if \(!isMyTurn \|\| busy\) return/);
  assert.match(room, /const isOwnPiece =/);
  for (const promotion of ['q', 'r', 'b', 'n']) {
    assert.ok(room.includes('["' + promotion + '"'), 'missing promotion choice ' + promotion);
  }
  assert.match(room, /Promote your pawn/);
});
