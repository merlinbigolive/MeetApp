import { getGameCorsHeaders, readGameJsonBody } from "../_shared/game-http.mjs";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { applyChessAction } from "../_shared/game-chess.ts";
import { applyLudoAction } from "../_shared/game-ludo.mjs";

const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const corsHeaders = getGameCorsHeaders(Deno.env.get("GAMES_ALLOWED_ORIGIN") || "");
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function readRoom(admin: ReturnType<typeof createClient<any>>, userId: string, roomId: string) {
  const initialized = await admin.rpc("games_initialize_room", { p_user_id: userId, p_room_id: roomId });
  if (initialized.error) throw initialized.error;
  const snapshot = await admin.rpc("games_get_room_snapshot", { p_user_id: userId, p_room_id: roomId });
  if (snapshot.error) throw snapshot.error;
  return snapshot.data as {
    room_id: string; game_type: "ludo" | "chess"; status: string;
    state_version: number; state: Record<string, unknown>; players: Array<Record<string, unknown>>;
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: "Games service is not configured." }, 503);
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

    const parsedBody = await readGameJsonBody(request);
    if (!parsedBody.ok) return json({ error: parsedBody.error }, parsedBody.status);
    const body = parsedBody.body;
    if (!isUuid(body?.room_id)) return json({ error: "Invalid game room." }, 400);
    const admin = createClient<any>(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const snapshot = await readRoom(admin, userId, body.room_id);
    if (!snapshot || !snapshot.state) return json({ error: "Game room is unavailable." }, 404);

    if (body.action === "snapshot") return json({ room: snapshot });
    if (body.action !== "roll" && body.action !== "move") return json({ error: "Unsupported game action." }, 400);
    if (snapshot.status !== "active") return json({ error: "This game has finished." }, 409);

    let nextState: Record<string, unknown>;
    let actionRecord: Record<string, unknown>;
    if (snapshot.game_type === "ludo") {
      const result = applyLudoAction(snapshot.state, userId,
        body.action === "roll" ? { type: "roll" } : { type: "move", tokenIndex: body.token_index });
      nextState = result.state;
      actionRecord = body.action === "roll"
        ? { type: "roll", dice: result.result.dice, skipped: result.result.skipped }
        : { type: "move", tokenIndex: body.token_index, captured: result.result.captured };
    } else {
      if (body.action !== "move") return json({ error: "Chess does not use dice." }, 400);
      nextState = applyChessAction(snapshot.state, userId, {
        type: "move", from: body.from, to: body.to, promotion: body.promotion,
      });
      actionRecord = { type: "move", from: body.from, to: body.to, promotion: body.promotion || null };
    }

    const applied = await admin.rpc("games_apply_action", {
      p_user_id: userId,
      p_room_id: body.room_id,
      p_expected_version: snapshot.state_version,
      p_action: actionRecord,
      p_next_state: nextState,
    });
    if (applied.error) {
      if (applied.error.code === "40001") return json({ error: "The board changed. Refresh and try again." }, 409);
      if (applied.error.code === "P0001" && /rate limit/i.test(applied.error.message || "")) return json({ error: "Too many game actions. Please wait a moment." }, 429);
      throw applied.error;
    }

    // Notification only; clients must fetch the canonical snapshot after this event.
    const stateVersion = applied.data?.state_version;
    const updateChannel = admin.channel(`game-room:${body.room_id}`, { config: { private: true } });
    try {
      const broadcastStatus = await updateChannel.send({
        type: "broadcast", event: "game_update",
        payload: { room_id: body.room_id, state_version: stateVersion },
      });
      if (broadcastStatus !== "ok") {
        console.error("Game update notification status:", broadcastStatus);
      }
    } catch (broadcastError) {
      console.error("Game update notification failed:", broadcastError);
    } finally {
      try {
        await admin.removeChannel(updateChannel);
      } catch (cleanupError) {
        console.error("Game update channel cleanup failed:", cleanupError);
      }
    }
    return json({ ok: true, room: applied.data });
  } catch (error) {
    console.error("Game action failed:", error);
    const message = error instanceof Error ? error.message : "";
    if (/Only room members|Only room members can access|Only room members can act/i.test(message)) {
      return json({ error: "Only players in this game can access it." }, 403);
    }
    if (/It is not your turn|legal chess move|token|dice|Ludo|chess move|active game/i.test(message)) {
      return json({ error: message }, 409);
    }
    return json({ error: "Game action failed. Please refresh and try again." }, 500);
  }
});
