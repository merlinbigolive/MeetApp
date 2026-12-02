const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const sql = read("supabase_meei_live_official_pk_scheduling.sql");
const edge = read("supabase/functions/livekit-control/index.ts");
const limits = read("supabase_meei_live_pk_rate_limits.sql");
const allowlist = read("supabase_meei_rate_limit_action_allowlist_fix.sql");
const runbook = read("docs/SUPABASE_MIGRATION_ORDER.md");
const core = read("supabase_meei_live_pk_battle_core.sql");

test("Official PK has a separate scheduled-request model and exact duration set", () => {
  assert.match(sql, /create table if not exists public\.live_official_pk_requests/i);
  assert.match(sql, /duration_minutes integer not null check \(duration_minutes in \(5, 10, 15, 30\)\)/i);
  assert.match(sql, /scheduled_at timestamptz not null/i);
  assert.match(sql, /selected_local_time timestamp without time zone/i);
  assert.match(sql, /canonical_scheduled_at := selected_local_time at time zone selected_sender_timezone/i);
  assert.match(sql, /daylight-saving transition/i);
  assert.match(sql, /sender_timezone text not null/i);
  assert.match(sql, /pg_timezone_names/);
  assert.match(sql, /pk_type in \('one_v_one', 'official'\)/);
  assert.match(sql, /pk_type='official' and official_request_id is not null/);
  assert.match(sql, /duration_minutes in \(3, 5, 10, 15, 30\)/);
  assert.match(core, /selected_duration_minutes not in \(3,5,10,15\)/);
});

test("Official PK create and response enforce identity, preferences, blocks and overlap", () => {
  assert.match(sql, /create_live_official_pk_request_server/);
  assert.match(sql, /receive_official_pk_requests=false/);
  assert.match(sql, /public\.user_blocks/);
  assert.match(sql, /if accept_request then[\s\S]*?user_blocks[\s\S]*?receive_official_pk_requests=false/);
  assert.match(sql, /already has an overlapping Official PK request/i);
  assert.match(sql, /respond_live_official_pk_request_server/);
  assert.match(sql, /req\.recipient_id<>actor/);
  assert.match(sql, /req\.scheduled_at<=now\(\)/);
  assert.match(sql, /if accept_request then[\s\S]*?receive_official_pk_requests=false/);
  assert.match(sql, /status=case when accept_request then 'accepted' else 'rejected' end/);
});

test("Official PK start is scheduled, atomic, session-locked and reuses the Live PK battle", () => {
  assert.match(sql, /start_live_official_pk_server/);
  assert.match(sql, /req\.status<>'accepted'/);
  assert.match(sql, /req\.scheduled_at>now\(\)/);
  assert.match(sql, /live_pk_session_locks/);
  assert.match(sql, /'active'[\s\S]*'official'/);
  assert.match(sql, /official_request_id/);
  assert.match(sql, /for update/);
  assert.match(sql, /mark_official_pk_unavailable_when_live_ends/);
  assert.match(sql, /sync_official_pk_request_after_battle/);
  assert.match(sql, /revoke all on function public\.start_live_official_pk_server\(uuid,uuid\) from public,anon,authenticated/i);
  assert.match(sql, /grant execute on function public\.start_live_official_pk_server\(uuid,uuid\) to service_role/i);
});

test("LiveKit endpoint checks publishing before create, accept and scheduled start", () => {
  for (const action of ["official_pk_create", "official_pk_inbox", "official_pk_respond", "official_pk_start"]) {
    assert.ok(edge.includes(`action === "${action}"`), `Missing Edge action ${action}`);
  }
  assert.match(edge, /\[5, 10, 15, 30\]\.includes\(durationMinutes\)/);
  assert.match(edge, /create_live_official_pk_request_server/);
  assert.match(edge, /respond_live_official_pk_request_server/);
  assert.match(edge, /start_live_official_pk_server/);
  assert.match(edge, /hasVideoTrack\(creator\)/);
  assert.match(edge, /status: "unavailable"/);
  assert.match(edge, /status: "expired"[\s\S]*?scheduled_at/);
  assert.match(edge, /official_pk_create.*official_pk_respond.*official_pk_start.*official_pk_inbox/);
});

test("Official PK creator UI keeps separate tabs, host/date/time/duration and explicit start", () => {
  const modal = read("LiveBroadcastModal.tsx");
  assert.match(modal, /setPkMode\("one_v_one"\)/);
  assert.match(modal, /setPkMode\("official"\)/);
  assert.match(modal, /Select Host/);
  assert.match(modal, /Select Date/);
  assert.match(modal, /Select Time/);
  assert.match(modal, /Select PK Duration/);
  assert.match(modal, /\(\[5,10,15,30\] as const\)/);
  assert.match(modal, /scheduled_local_time: scheduledLocalTime/);
  assert.match(modal, /sender_timezone: getDeviceTimezone\(\)/);
  assert.match(modal, /Start Official PK/);
  assert.match(modal, /official_pk_respond/);
  assert.match(modal, /official_pk_start/);
  assert.match(modal, /Accept/);
  assert.match(modal, /Reject/);
});

test("Official PK rate limits are synchronized across wrapper, private table and function", () => {
  for (const key of [
    "livekit_official_pk_create",
    "livekit_official_pk_respond",
    "livekit_official_pk_start",
    "livekit_official_pk_inbox",
  ]) {
    assert.ok(limits.includes(`when '${key}'`), `Missing rate limit for ${key}`);
    assert.ok(allowlist.includes(`'${key}'`), `Missing private allowlist entry for ${key}`);
  }
  assert.match(limits, /livekit_official_pk_create' then v_limit := 5; v_window := 3600/);
  assert.match(runbook, /supabase_meei_live_official_pk_scheduling\.sql/);
  assert.match(runbook, /must be last/i);
});
