const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const edge = read("supabase/functions/livekit-control/index.ts");
const ui = read("LiveBroadcastModal.tsx");
const setup = read("supabase_meei_privacy_settings_setup.sql");
const migration = read("supabase_meei_live_pk_request_preferences.sql");

test("PK preferences are independent, account-scoped, and default ON for existing users", () => {
  assert.match(setup, /receive_1v1_pk_requests boolean not null default true/i);
  assert.match(setup, /receive_official_pk_requests boolean not null default true/i);
  assert.match(setup, /'receive_1v1_pk_requests'/);
  assert.match(setup, /'receive_official_pk_requests'/);
  assert.match(setup, /receive_1v1_pk_requests = case when p_settings \? 'receive_1v1_pk_requests'/);
  assert.match(setup, /receive_official_pk_requests = case when p_settings \? 'receive_official_pk_requests'/);
  assert.match(migration, /add column if not exists receive_1v1_pk_requests boolean not null default true/i);
  assert.match(migration, /add column if not exists receive_official_pk_requests boolean not null default true/i);
  assert.match(edge, /eq\("user_id", user\.id\)/);
});

test("1V1 incoming preference is checked server-side for new invites and acceptance", () => {
  assert.match(edge, /opponentPkPreferences\?\.receive_1v1_pk_requests === false/);
  assert.match(edge, /ownPkPreferences\?\.receive_1v1_pk_requests === false/);
  assert.match(edge, /action === "pk_preferences_update"/);
  assert.match(edge, /\["receive_1v1_pk_requests", "receive_official_pk_requests"\]\.includes\(key\)/);
});

test("PK settings UI keeps separate switches and explains outgoing requests are unaffected", () => {
  assert.match(ui, /Receive 1V1 PK Requests/);
  assert.match(ui, /Receive Official PK Requests/);
  assert.match(ui, /This does not affect requests you send/);
  assert.match(ui, /openPkSettings/);
  assert.match(ui, /updatePkPreference/);
});
