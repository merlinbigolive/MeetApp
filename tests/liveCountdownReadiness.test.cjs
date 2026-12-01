const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const live = fs.readFileSync(path.join(__dirname, "..", "LiveBroadcastModal.tsx"), "utf8");
const control = fs.readFileSync(path.join(__dirname, "..", "supabase", "functions", "livekit-control", "index.ts"), "utf8");
const design = fs.readFileSync(path.join(__dirname, "..", "docs", "MEEI_LIVE_PREVIEW_STABILITY_AND_NATURAL_GLOW.md"), "utf8");

test("creator countdown waits for LiveKit connection and a local camera track", () => {
  assert.match(live, /onConnected=\{\(\) => \{ setCreatorRoomConnected\(true\)/);
  assert.match(live, /onDisconnected=\{\(\) => setCreatorRoomConnected\(false\)\}/);
  assert.match(live, /connected=\{isCreator \? creatorRoomConnected : true\}/);
  assert.match(live, /const hasLocalVideo = !!localVideo/);
  assert.match(live, /if \(!creator \|\| !connected \|\| !hasLocalVideo \|\| !supabase\)/);
});

test("server confirms the creator's published camera before countdown", () => {
  const ready = control.indexOf('if (action === "ready")');
  const activate = control.indexOf('if (action === "activate")');
  assert.ok(ready >= 0 && activate > ready, "readiness action must be checked before activation");
  assert.match(control.slice(ready, activate), /rooms\.listParticipants\(roomName\)/);
  assert.match(control.slice(ready, activate), /hasVideoTrack\(creator\)/);
});

test("countdown is centered and Live activation is delayed until after 3-2-1", () => {
  assert.match(live, /setCountdown\(3\)/);
  assert.match(live, /setCountdown\(2\)/);
  assert.match(live, /setCountdown\(1\)/);
  assert.match(live, /\}, 3000\)/);
  assert.match(live, /countdownOverlay/);
  assert.match(live, /countdownNumber/);
  assert.match(design, /centered, smooth \*\*3 → 2 → 1\*\* countdown/);
});
