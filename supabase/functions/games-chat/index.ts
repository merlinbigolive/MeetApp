import { readGameJsonBody } from "../_shared/game-http.mjs";
import { containsUnsupportedGameEmoji } from "../_shared/game-chat.mjs";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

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
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error("Game chat server configuration is incomplete.");
      return json({ error: "Game chat is not configured on the server." }, 500);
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
    if (!isUuid(body?.room_id)) return json({ error: "Invalid game room." }, 400);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const userId = authData.user.id;
    const action = String(body?.action || "");

    if (action === "send") {
      if (typeof body.message !== "string") return json({ error: "Enter a text message." }, 400);
      const message = body.message.trim();
      if (containsUnsupportedGameEmoji(message)) {
        return json({ error: "Only the approved MEEi Games emojis are allowed in chat." }, 400);
      }
      if (message.length < 1 || message.length > 300) {
        return json({ error: "Game chat messages must be 1 to 300 characters." }, 400);
      }
      const { data, error } = await admin.rpc("games_send_chat_message", {
        p_user_id: userId,
        p_room_id: body.room_id,
        p_body: message,
      });
      if (error) {
        if (error.code === "P0001" && /rate limit/i.test(error.message || "")) {
          return json({ error: "Please slow down before sending another message." }, 429);
        }
        if (error.code === "42501") return json({ error: "Only players in this game can send chat." }, 403);
        throw error;
      }
      const row = Array.isArray(data) ? data[0] : data;
      return json({ ok: true, message: row || null });
    }

    if (action === "list") {
      const beforeId = body.before_id === undefined || body.before_id === null
        ? null
        : Number(body.before_id);
      if (beforeId !== null && (!Number.isSafeInteger(beforeId) || beforeId < 1)) {
        return json({ error: "Invalid chat cursor." }, 400);
      }
      const requestedLimit = body.limit === undefined ? 50 : Number(body.limit);
      if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 50) {
        return json({ error: "Chat page size must be between 1 and 50." }, 400);
      }
      const { data, error } = await admin.rpc("games_list_chat_messages", {
        p_user_id: userId,
        p_room_id: body.room_id,
        p_before_id: beforeId,
        p_limit: requestedLimit,
      });
      if (error) {
        if (error.code === "42501") return json({ error: "Only players in this game can read chat." }, 403);
        throw error;
      }
      return json({ messages: Array.isArray(data) ? data : [] });
    }

    return json({ error: "Unsupported game chat action." }, 400);
  } catch (error) {
    console.error("Game chat request failed:", error);
    return json({ error: "Game chat failed. Please try again." }, 500);
  }
});
