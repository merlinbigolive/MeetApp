const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const modal = read("LiveBroadcastModal.tsx");
const edge = read("supabase/functions/livekit-control/index.ts");
const core = read("supabase_meei_live_pk_battle_core.sql");
const patch = read("supabase_meei_live_pk_1v1_duration_update.sql");

test("1V1 PK exposes exactly the approved four durations in the creator UI", () => {
  assert.match(modal, /useState<3 \| 5 \| 10 \| 15>\(5\)/);
  assert.match(modal, /\(\[3,5,10,15\] as const\)/);
  assert.match(modal, /pkInviteAction}>Connect</);
});

test("1V1 PK duration is enforced by Edge Function and SQL RPC", () => {
  assert.match(edge, /\[3, 5, 10, 15\]\.includes\(durationMinutes\)/);
  assert.match(core, /duration_minutes integer not null check \(duration_minutes in \(3,5,10,15\)\)/);
  assert.match(core, /selected_duration_minutes not in \(3,5,10,15\)/);
  assert.match(patch, /check \(duration_minutes in \(3, 5, 10, 15\)\) not valid/);
  assert.match(patch, /selected_duration_minutes not in \(3, 5, 10, 15\)/);
});

test("duration patch preserves privileged RPC execution and does not apply itself", () => {
  assert.match(patch, /revoke all on function public\.create_live_pk_invite_server\(uuid, uuid, integer\)[\s\S]*from public, anon, authenticated/i);
  assert.match(patch, /grant execute on function public\.create_live_pk_invite_server\(uuid, uuid, integer\)[\s\S]*to service_role/i);
  assert.match(patch, /has NOT been applied to production/);
});
