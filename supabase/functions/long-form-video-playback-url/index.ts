import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const bucket = "meei-long-form-videos";
const signedUrlTtlSeconds = 60 * 60;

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

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Playback service is not configured." }, 503);
  }

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "Authentication required." }, 401);

  try {
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Invalid session." }, 401);

    const body = await request.json();
    const videoId = typeof body?.video_id === "string" ? body.video_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(videoId)) {
      return json({ error: "A valid video ID is required." }, 400);
    }

    const { data: allowed, error: rateError } = await userClient.rpc(
      "consume_long_form_video_playback_limit",
    );
    if (rateError) return json({ error: "Playback service is not ready. Please try again later." }, 503);
    if (allowed !== true) return json({ error: "Playback request limit reached. Try again later." }, 429);

    // The user's JWT is used for this read, so long_form_videos RLS enforces
    // owner/follower/private-profile/block visibility before service-role signing.
    const { data: video, error: videoError } = await userClient
      .from("long_form_videos")
      .select("id, playback_storage_path")
      .eq("id", videoId)
      .eq("status", "ready")
      .maybeSingle();

    if (videoError) return json({ error: "Could not authorize this video." }, 403);
    if (!video?.playback_storage_path) return json({ error: "Video not found." }, 404);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: signed, error: signedError } = await admin.storage
      .from(bucket)
      .createSignedUrl(video.playback_storage_path, signedUrlTtlSeconds);

    if (signedError || !signed?.signedUrl) {
      return json({ error: "Could not create a playback link." }, 503);
    }

    return json({
      video_id: video.id,
      playback_url: signed.signedUrl,
      expires_in: signedUrlTtlSeconds,
    });
  } catch {
    // Never log JWTs, signed URLs, request bodies, or user media metadata.
    return json({ error: "Could not authorize playback. Please try again." }, 500);
  }
});
