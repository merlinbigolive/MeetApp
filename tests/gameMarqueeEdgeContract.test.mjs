import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase_games_marquee_draft.sql", import.meta.url), "utf8");
const edge = readFileSync(new URL("../supabase/functions/games-marquee/index.ts", import.meta.url), "utf8");
const config = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8");

test("birthday storage stays private and feed includes only opted-in users", () => {
  assert.match(sql, /private\.games_birthday_profiles/);
  assert.match(sql, /bp\.opted_in = true/);
  assert.match(sql, /extract\(month from \(now\(\) at time zone bp\.time_zone\)::date\)::smallint = bp\.birthday_month/);
  assert.match(sql, /extract\(day from \(now\(\) at time zone bp\.time_zone\)::date\)::smallint = bp\.birthday_day/);
  const feedFunction = sql.split('create or replace function public.games_marquee_get_feed')[1].split('create or replace function public.games_marquee_admin_list')[0];
  assert.doesNotMatch(feedFunction.split('language plpgsql')[0], /date_of_birth|birthday_year/i);
  assert.doesNotMatch(sql, /date_of_birth/);
  assert.match(sql, /revoke all on schema private from anon, authenticated/i);
  assert.match(sql, /alter table private\.games_birthday_profiles enable row level security/i);
});

test("Games marquee admin actions fail closed until protected MEEi RBAC exists", () => {
  assert.match(sql, /false \/\* FAIL CLOSED: wire protected private\.verification_admin_assignments/);
  assert.doesNotMatch(sql, /raw_app_meta_data\s*->>\s*'meei_role'/);
  assert.match(sql, /private\.games_marquee_audit/);
  assert.match(sql, /revoke all on function public\.games_marquee_admin_upsert[\s\S]*from public, anon, authenticated/i);
  assert.match(edge, /const isAdmin = \(_user:[\s\S]*\) => false/);
  assert.match(edge, /isAdmin\(authData\.user\)/);
  assert.match(edge, /auth\.getUser\(jwt\)/);
  assert.doesNotMatch(edge, /user_metadata|app_metadata\?\.meei_role/);
});

test("games marquee Edge Function is configured for its own JWT verification", () => {
  assert.match(config, /\[functions\.games-marquee\]\s+verify_jwt = true/);
  assert.match(edge, /auth\.getUser\(jwt\)/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
});


test("new birthday settings use the device timezone unless the user already saved one", () => {
  assert.match(edge, /time_zone: row\?\.time_zone \|\| null/);
  const settings = readFileSync(new URL("../GamesBirthdaySettings.tsx", import.meta.url), "utf8");
  assert.match(settings, /resolvedOptions\(\)\.timeZone/);
  assert.match(settings, /data\?\.time_zone[\s\S]*detectedZone/);
});
