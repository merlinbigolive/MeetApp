const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const standard = fs.readFileSync(path.join(__dirname, "..", "docs", "MEEI_PREMIUM_UI_STANDARD.md"), "utf8");

test("global premium UI standard covers every major MEEi screen family", () => {
  for (const item of ["Feed and posts", "Reels and videos", "Profiles", "Live and PK", "Messages", "Games", "Settings, Creator Center, and Admin Panel"]) {
    assert.ok(standard.includes(item), `Missing premium UI coverage: ${item}`);
  }
});

test("locked navigation and Live dock rules remain explicit", () => {
  assert.ok(standard.includes("FEED, SEARCH, LIVE, center + CREATE, GAMES, MESSAGE, PROFILE"));
  assert.ok(standard.includes("Create Post and Go Live"));
  assert.ok(standard.includes("Write a Message"));
  assert.ok(standard.includes("Write a Comment"));
  assert.ok(standard.includes("No labels beneath dock icons"));
});
