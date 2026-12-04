import { readGameJsonBody } from "../_shared/game-http.mjs";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import {
  countryCodeToFlag,
  isValidMonthDay,
  isValidTimeZone,
  normalizeMarqueeMessage,
} from "../_shared/game-marquee.mjs";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const isUuid = (value: unknown): value is string =>
  typeof value === "string"
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

// Fail closed until the protected MEEi role-assignment table and country-scope
// authorization are implemented and verified. Legacy JWT metadata is not authority.
const isAdmin = (_user: { app_metadata?: Record<string, unknown> }) => false;

const toIsoOrNull = (value: unknown): string | null | undefined => {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Games marquee server configuration is incomplete.");
      return json({ error: "Games marquee is not configured on the server." }, 500);
    }

    const authorization = request.headers.get("Authorization") || "";
    const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!jwt) return json({ error: "Sign in required." }, 401);

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user) return json({ error: "Invalid or expired session." }, 401);

    const parsedBody = await readGameJsonBody(request);
    if (!parsedBody.ok) return json({ error: parsedBody.error }, parsedBody.status);
    const body = parsedBody.body;
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const userId = authData.user.id;
    const action = String(body?.action || "");

    if (action === "get_birthday_settings") {
      const { data, error } = await admin.rpc("games_marquee_get_my_birthday", { p_user_id: userId });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : null;
      return json({
        birthday: row?.birthday_month && row?.birthday_day
          ? String(row.birthday_month).padStart(2, '0') + '-' + String(row.birthday_day).padStart(2, '0')
          : '',
        opted_in: row?.opted_in === true,
        time_zone: row?.time_zone || "UTC",
      });
    }

    if (action === "set_birthday") {
      if (typeof body.opted_in !== "boolean") {
        return json({ error: "Choose whether your birthday may appear in the game ticker." }, 400);
      }
      const birthday = body.birthday === null ? null : body.birthday;
      if (birthday !== null && !isValidMonthDay(birthday)) {
        return json({ error: "Enter your birthday as MM-DD." }, 400);
      }
      const [month, day] = birthday ? birthday.split("-").map(Number) : [null, null];
      const timeZone = body.time_zone === undefined ? "UTC" : body.time_zone;
      if (!isValidTimeZone(timeZone)) return json({ error: "Choose a valid time zone." }, 400);
      if (birthday === null && body.opted_in) {
        return json({ error: "Add your birthday before enabling birthday display." }, 400);
      }

      const { error } = await admin.rpc("games_marquee_set_my_birthday", {
        p_user_id: userId,
        p_birthday_month: month,
        p_birthday_day: day,
        p_opted_in: body.opted_in,
        p_time_zone: timeZone,
      });
      if (error) throw error;
      return json({ ok: true, birthday_display_enabled: body.opted_in });
    }

    if (action === "feed") {
      const gameType = String(body?.game_type || "");
      if (!["ludo", "chess"].includes(gameType)) return json({ error: "Choose Ludo or Chess." }, 400);
      const { data, error } = await admin.rpc("games_marquee_get_feed", { p_game_type: gameType });
      if (error) throw error;
      const items = (Array.isArray(data) ? data : []).map((item) => ({
        ...item,
        country_flag: item.item_type === "birthday" ? countryCodeToFlag(item.country_code) : null,
      }));
      return json({ items });
    }

    if (["admin_list", "admin_upsert", "admin_delete"].includes(action)) {
      if (!isAdmin(authData.user)) return json({ error: "Admin access required." }, 403);
    }

    if (action === "admin_list") {
      const { data, error } = await admin.rpc("games_marquee_admin_list", { p_actor_user_id: userId });
      if (error) throw error;
      return json({ announcements: Array.isArray(data) ? data : [] });
    }

    if (action === "admin_upsert") {
      const message = normalizeMarqueeMessage(body?.message);
      const gameScope = String(body?.game_scope || "");
      if (!message) return json({ error: "Announcement must be 1 to 240 plain-text characters." }, 400);
      if (!["ludo", "chess", "both"].includes(gameScope)) {
        return json({ error: "Choose Ludo, Chess or both games." }, 400);
      }
      if (body.is_active !== undefined && typeof body.is_active !== "boolean") {
        return json({ error: "Invalid announcement status." }, 400);
      }
      const startsAt = body.starts_at === undefined ? new Date().toISOString() : toIsoOrNull(body.starts_at);
      const endsAt = body.ends_at === undefined ? null : toIsoOrNull(body.ends_at);
      if (!startsAt || startsAt === null || endsAt === undefined) {
        return json({ error: "Enter valid announcement start and end times." }, 400);
      }
      if (endsAt !== null && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
        return json({ error: "End time must be after start time." }, 400);
      }
      if (body.announcement_id !== undefined && body.announcement_id !== null && !isUuid(body.announcement_id)) {
        return json({ error: "Invalid announcement ID." }, 400);
      }

      const { data, error } = await admin.rpc("games_marquee_admin_upsert", {
        p_actor_user_id: userId,
        p_announcement_id: body.announcement_id ?? null,
        p_game_scope: gameScope,
        p_message: message,
        p_is_active: body.is_active ?? false,
        p_starts_at: startsAt,
        p_ends_at: endsAt,
      });
      if (error) throw error;
      return json({ ok: true, announcement_id: data });
    }

    if (action === "admin_delete") {
      if (!isUuid(body?.announcement_id)) return json({ error: "Invalid announcement ID." }, 400);
      const { data, error } = await admin.rpc("games_marquee_admin_delete", {
        p_actor_user_id: userId,
        p_announcement_id: body.announcement_id,
      });
      if (error) throw error;
      return json({ ok: data === true });
    }

    return json({ error: "Unsupported games marquee action." }, 400);
  } catch (error) {
    console.error("Games marquee request failed:", error);
    const message = error instanceof Error ? error.message : "";
    if (/Admin access required/i.test(message)) return json({ error: "Admin access required." }, 403);
    if (/Announcement not found/i.test(message)) return json({ error: "Announcement not found." }, 404);
    return json({ error: "Games marquee request failed. Please try again." }, 500);
  }
});
