const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const spec = fs.readFileSync(
  path.join(__dirname, "..", "docs", "MEEI_LIVE_CREATOR_CONTROLS_AND_OFFICIAL_PK.md"),
  "utf8",
);

test("creator live toolbar and guest modes remain specified", () => {
  for (const item of ["Message", "Three-line Menu", "Music List", "Filters", "Guest Live", "Audio Guest", "Video Guest", "Gift Box"]) {
    assert.ok(spec.includes(item), `Missing approved creator control: ${item}`);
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
