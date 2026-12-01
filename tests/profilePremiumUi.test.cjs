const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "..", "App.tsx"), "utf8");

test("profile keeps the edge-to-edge media gallery and premium identity/content cards", () => {
  assert.ok(app.includes("<ProfileEdgeGallery media={media} onOpen={setViewer} />"));
  assert.ok(app.includes("marginHorizontal: 14, backgroundColor: C.panel, borderRadius: 24"));
  assert.ok(app.includes("profileContentSection, { marginHorizontal: 14"));
});

test("public numeric/custom ID is read safely and shown with owner-only Change ID action", () => {
  assert.ok(app.includes(".select('public_user_id').eq('id', userId).maybeSingle()"));
  assert.ok(app.includes(".select('public_user_id').eq('id', selectedProfile.id).maybeSingle()"));
  assert.ok(app.includes("ID : {profilePublicUserId}"));
  assert.ok(app.includes("accessibilityLabel=\"Change Public User ID\""));
  assert.ok(app.includes("isOwnProfile"));
  assert.ok(app.includes("secure server-side ID change workflow is not active yet"));
});

test("only approved Verified profiles receive VIP tabs and marquee editing", () => {
  assert.ok(app.includes("vipActive={vipProfileActive && vipBlueTickApproved}"));
  assert.ok(app.includes("{vipActive ? ("));
  assert.ok(app.includes("{vipProfileActive && vipBlueTickApproved ? <>"));
  assert.ok(app.includes("canEditMarquee={isOwnProfile && vipProfileActive && vipBlueTickApproved}"));
});

test("Edit Profile keeps the approved concise field set", () => {
  for (const label of ["Profile Type", "Name", "User ID", "Bio", "Website", "Public Account", "Private Account", "Marquee Scrolling"]) {
    assert.ok(app.includes(">" + label + "</Text>"), "Missing Edit Profile field: " + label);
  }
});
