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

test("server independently verifies the creator's published camera at activation", () => {
  const activate = control.indexOf('if (action === "activate")');
  assert.ok(activate >= 0, "activation action must exist");
  assert.match(control.slice(activate, activate + 1100), /rooms\.listParticipants\(roomName\)/);
  assert.match(control.slice(activate, activate + 1100), /hasVideoTrack\(creator\)/);
  assert.doesNotMatch(control, /action === "ready"/);
});

test("countdown is centered, animated and delays Live activation until after 3-2-1", () => {
  assert.match(live, /setCountdown\(3\)/);
  assert.match(live, /setCountdown\(2\)/);
  assert.match(live, /setCountdown\(1\)/);
  assert.match(live, /\}, 3000\)/);
  assert.match(live, /countdownOverlay/);
  assert.match(live, /countdownNumber/);
  assert.match(live, /Animated\.spring/);
  assert.match(live, /Animated\.parallel/);
  assert.match(live, /if \(cancelled\) \{[\s\S]*?action: "end", session_id: data\.session_id/);
  assert.match(design, /centered, smoothly scaling and fading \*\*3 → 2 → 1\*\* countdown/);
});

test("creator gets a pre-Live preview and the same camera track is manually published", () => {
  assert.match(live, /createLocalVideoTrack\(\{ facingMode: "user", resolution: \{ width: 1280, height: 720, frameRate: 30 \}, frameRate: 30 \}\)/);
  assert.match(live, /Camera Preview/);
  assert.match(live, /previewTrack\.mediaStream as unknown as \{ toURL\?: \(\) => string \} \| undefined/);
  assert.match(live, /video=\{false\}/);
  assert.match(live, /publishTrack\(previewTrack\)/);
  assert.match(live, /previewTrack=\{isCreator \? previewTrack : null\}/);
  assert.match(live, /previewStatus !== "ready"/);
  assert.match(live, /if \(isCreator\) stopCameraPreview\(\)/);
});

test("creator camera preview fills the screen with overlay controls", () => {
  assert.match(live, /<View style=\{styles\.previewFullScreenRoot\}>/);
  assert.match(live, /style=\{styles\.previewFullScreenVideo\}/);
  assert.match(live, /objectFit="cover"/);
  assert.match(live, /previewTopBar/);
  assert.match(live, /previewBottomPanel/);
  assert.match(live, /previewStartButton/);
  assert.doesNotMatch(live, /<View style=\{styles\.previewFrame\}>/);
  assert.match(design, /full-screen creator camera preview/);
});

test("pre-Live camera permission failures can be retried and pending tracks are discarded", () => {
  assert.match(live, /setPreviewRetryKey\(value => value \+ 1\)/);
  assert.match(live, /requestId !== previewRequestIdRef\.current/);
  assert.match(live, /track\.stop\(\)/);
});
