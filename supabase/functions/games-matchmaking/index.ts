import { readGameJsonBody } from "../_shared/game-http.mjs";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { selectFairMatch } from "../_shared/game-matchmaking.mjs";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const fallbackAfterMsRaw = Deno.env.get("GAMES_MATCHMAKING_FALLBACK_MS") || "";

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

const isGameType = (value: unknown): value is "ludo" | "chess" =>
  value === "ludo" || value === "chess";

const readFallbackAfterMs = () => {
  const value = Number(fallbackAfterMsRaw);
  return fallbackAfterMsRaw.trim() !== "" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Game matchmaking server configuration is incomplete.");
      return json({ error: "Game matchmaking is not configured on the server." }, 500);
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
    const userId = authData.user.id;

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const parsedBody = await readGameJsonBody(request);
    if (!parsedBody.ok) return json({ error: parsedBody.error }, parsedBody.status);
    const body = parsedBody.body;
    const action = String(body?.action || "");

    if (action === "get_preferences") {
      const { data, error } = await admin.rpc("games_get_my_matchmaking_profile", {
        p_user_id: userId,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : null;
      return json({
        gender_matchmaking_opt_in: row?.opted_in === true,
        matchmaking_gender: row?.matching_gender || "undisclosed",
      });
    }

    if (action === "set_preferences") {
      if (typeof body.gender_matchmaking_opt_in !== "boolean") {
        return json({ error: "Choose whether to opt in to gender-balanced matchmaking." }, 400);
      }
      const optedIn = body.gender_matchmaking_opt_in;
      const gender = optedIn ? String(body.matchmaking_gender || "") : "undisclosed";
      if (optedIn && !["male", "female", "undisclosed"].includes(gender)) {
        return json({ error: "Choose male, female, or undisclosed." }, 400);
      }
      const { error } = await admin.rpc("games_set_matchmaking_profile", {
        p_user_id: userId,
        p_gender: gender,
        p_opted_in: optedIn,
      });
      if (error) {
        if (error.code === "55000") return json({ error: "Leave the matchmaking queue or finish your game before changing this preference." }, 409);
        throw error;
      }
      return json({ ok: true, gender_matchmaking_opt_in: optedIn });
    }

    if (action === "cancel") {
      if (!isGameType(body.game_type)) return json({ error: "Choose Ludo or Chess." }, 400);
      const { data, error } = await admin.rpc("games_queue_leave", {
        p_user_id: userId,
        p_game_type: body.game_type,
      });
      if (error) throw error;
      return json({ ok: true, cancelled: data === true });
    }

    if (action !== "join") return json({ error: "Unsupported matchmaking action." }, 400);
    if (!isGameType(body.game_type)) return json({ error: "Choose Ludo or Chess." }, 400);

    const fallbackAfterMs = readFallbackAfterMs();
    if (fallbackAfterMs === null) {
      console.error("GAMES_MATCHMAKING_FALLBACK_MS is missing or invalid.");
      return json({ error: "Game matchmaking is temporarily unavailable." }, 503);
    }

    // Only update the private preference when the client explicitly sends the
    // opt-in choice. Never infer gender from a name, photo, or profile fields.
    if (typeof body.gender_matchmaking_opt_in === "boolean") {
      const optedIn = body.gender_matchmaking_opt_in;
      const gender = optedIn ? String(body.matchmaking_gender || "") : "undisclosed";
      if (optedIn && !["male", "female", "undisclosed"].includes(gender)) {
        return json({ error: "Choose male, female, or undisclosed." }, 400);
      }
      const { error } = await admin.rpc("games_set_matchmaking_profile", {
        p_user_id: userId,
        p_gender: gender,
        p_opted_in: optedIn,
      });
      if (error) {
        if (error.code === "55000") return json({ error: "Leave the matchmaking queue or finish your game before changing this preference." }, 409);
        throw error;
      }
    }

    // Make retries idempotent: if the response to an earlier join was lost,
    // return the existing active room instead of creating another queue ticket.
    const { data: activeRoomId, error: activeRoomError } = await admin.rpc("games_get_my_active_room", {
      p_user_id: userId,
      p_game_type: body.game_type,
    });
    if (activeRoomError) throw activeRoomError;
    if (activeRoomId) return json({ status: "matched", room_id: activeRoomId, reused_existing_match: true });

    const { error: queueError } = await admin.rpc("games_queue_join", {
      p_user_id: userId,
      p_game_type: body.game_type,
    });
    if (queueError) {
      if (queueError.code === "23505") return json({ error: "You are already queued for or playing another game." }, 409);
      throw queueError;
    }

    const findAndCreateMatch = async () => {
      const { data: rows, error: candidateError } = await admin.rpc("games_matchmaking_candidates", {
        p_game_type: body.game_type,
        p_limit: 16,
        p_required_user_id: userId,
      });
      if (candidateError) throw candidateError;
      const candidates = (Array.isArray(rows) ? rows : []).map((row: any) => ({
        userId: row.user_id,
        gender: row.matching_gender,
        optedIn: row.opted_in === true,
        queuedAtMs: Date.parse(row.queued_at),
        recentOpponentCounts: row.recent_opponent_counts || {},
      }));
      const selected = selectFairMatch({
        gameType: body.game_type,
        candidates,
        requiredUserId: userId,
        nowMs: Date.now(),
        fallbackAfterMs,
      });
      if (!selected) return null;

      const { data: roomId, error: createError } = await admin.rpc("games_create_match_from_queue", {
        p_game_type: body.game_type,
        p_user_ids: selected.userIds,
      });
      if (createError) {
        if (createError.code === "40001" || createError.code === "23505") return null;
        throw createError;
      }
      return { roomId, usedFallback: selected.usedFallback };
    };

    let match = await findAndCreateMatch();
    // Another Edge Function may have claimed one of these tickets. Re-read the
    // queue once; the SQL RPC is the final atomic arbiter of ticket ownership.
    if (!match) match = await findAndCreateMatch();
    if (!match) {
      const { data: roomAfterRace, error: roomAfterRaceError } = await admin.rpc("games_get_my_active_room", {
        p_user_id: userId,
        p_game_type: body.game_type,
      });
      if (roomAfterRaceError) throw roomAfterRaceError;
      if (roomAfterRace) {
        return json({ status: "matched", room_id: roomAfterRace, reused_existing_match: true });
      }
      return json({ status: "waiting", game_type: body.game_type });
    }

    return json({
      status: "matched",
      room_id: match.roomId,
      game_type: body.game_type,
      player_count: body.game_type === "ludo" ? 4 : 2,
      used_wait_timeout_fallback: match.usedFallback,
    });
  } catch (error) {
    console.error("Game matchmaking request failed:", error);
    if (error && typeof error === "object" && "code" in error && error.code === "P0001" && "message" in error && /rate limit/i.test(String(error.message))) {
      return json({ error: "Too many matchmaking requests. Please wait before trying again." }, 429);
    }
    return json({ error: "Matchmaking failed. Please try again." }, 500);
  }
});
