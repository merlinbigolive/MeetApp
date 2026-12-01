const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const spec = fs.readFileSync(
  path.join(__dirname, "..", "docs", "MEEI_LIVE_CREATOR_CONTROLS_AND_OFFICIAL_PK.md"),
  "utf8",
);
const liveSource = fs.readFileSync(path.join(__dirname, "..", "LiveBroadcastModal.tsx"), "utf8");

test("shared Live dock and creator-only broadcast tools remain specified", () => {
  for (const item of ["Write a Message", "Write a Comment", "Three-line Creator Tools Menu", "INBOX", "LIVE EFFECTS", "FLIP CAMERA", "MICROPHONE", "COMMENTS", "SHARE LIVE", "MODERATION", "LIVE SETTINGS", "Games remain on the dedicated GAMES page", "Guest Live", "Audio Guest", "Video Guest", "Gift Box"]) {
    assert.ok(spec.includes(item), `Missing approved Live control: ${item}`);
  }
  assert.match(liveSource, /<View style=\{\[styles\.creatorLiveDock, \{ bottom: Math\.max\(18, safeAreaInsets\.bottom \+ 10\) \}\]\}>/);
  assert.match(liveSource, /placeholder=\{isCreator \? "Write a Message" : "Write a Comment"\}/);
  assert.match(liveSource, /<Text style=\{styles\.pkMarkBlue\}>P<\/Text><Text style=\{styles\.pkMarkPink\}>K<\/Text>/);
  assert.doesNotMatch(liveSource, /creatorDockLabel/);
});

test("creator menu excludes Games and wires Inbox and comment visibility", () => {
  for (const item of ["INBOX", "LIVE EFFECTS", "FLIP CAMERA", "MICROPHONE", "SHARE LIVE", "MODERATION", "LIVE SETTINGS"]) {
    assert.ok(liveSource.includes(`<Text style={styles.creatorToolsRowTitle}>${item}</Text>`), `Missing creator tool: ${item}`);
  }
  assert.ok(liveSource.includes("<Text style={styles.creatorToolsRowTitle}>COMMENTS ·"));
  assert.doesNotMatch(liveSource, /creatorToolsRowTitle}>GAMES</);
  assert.match(liveSource, /setIsMinimized\(true\); onOpenInbox\(\)/);
  assert.match(liveSource, /setShowLiveComments\(value => !value\)/);
  assert.match(liveSource, /visible && !isMinimized/);
});

test("Live comment replies remain public, threaded, and moderation-aware", () => {
  for (const item of ["@username", "public Live chat", "block, mute, kick, deletion, and moderation restrictions", "server-authoritative"]) {
    assert.ok(spec.includes(item), `Missing Live reply safety requirement: ${item}`);
  }
});

test("1V1 and Official PK keep their separate duration sets", () => {
  assert.match(spec, /1V1[\s\S]*?3, 5, 10, or 15 minutes/);
  assert.match(spec, /Official PK[\s\S]*?5, 10, 15, or 30 minutes/);
  assert.match(spec, /\| 1V1 \| 3, 5, 10, 15 minutes \|/);
  assert.match(spec, /\| Official PK \| 5, 10, 15, 30 minutes \|/);
});

test("PK request preferences are independent and server-enforced", () => {
  assert.ok(spec.includes("Receive 1V1 PK Requests — ON/OFF"));
  assert.ok(spec.includes("Receive Official PK Requests — ON/OFF"));
  assert.match(spec, /Enforce the preference server-side/);
});

test("Official PK requires host, date, time, duration, and explicit response", () => {
  for (const item of ["Select Host", "Select Date", "Select Time", "Select PK Duration", "Send Request", "Accept and Reject"]) {
    assert.ok(spec.includes(item), `Missing Official PK requirement: ${item}`);
  }
  assert.match(spec, /canonical server timestamp/);
  assert.match(spec, /must not silently start a PK/);
});

test("Live menu keeps the stream resumable when opening Inbox", () => {
  assert.match(liveSource, /setIsMinimized\(true\); onOpenInbox\(\)/);
  assert.match(liveSource, /RETURN TO LIVE/);
  assert.match(liveSource, /visible && !isMinimized/);
});
