import test from "node:test";
import assert from "node:assert/strict";
import { GAME_CHAT_EMOJIS, containsUnsupportedGameEmoji } from "../supabase/functions/_shared/game-chat.mjs";

test("permits exactly the approved MEEi Games chat emojis", () => {
  for (const emoji of GAME_CHAT_EMOJIS) assert.equal(containsUnsupportedGameEmoji(emoji), false);
  assert.equal(containsUnsupportedGameEmoji("Good game 👋😁"), false);
});

test("rejects unapproved pictographs, flags, skin-tone modifiers and keycaps", () => {
  for (const emoji of ["😂", "❤️", "🇮🇳", "👍🏽", "1️⃣"]) {
    assert.equal(containsUnsupportedGameEmoji(emoji), true, emoji);
  }
});

test("does not reject ordinary punctuation or numbers", () => {
  assert.equal(containsUnsupportedGameEmoji("Chess 2 - Ludo #1"), false);
});
