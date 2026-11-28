import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const bucket = "meei-long-form-videos";
const uploadsEnabled = Deno.env.get("MEEI_LONG_VIDEO_UPLOADS_ENABLED") === "true";
const maxUploadBytes = Number(Deno.env.get("MEEI_LONG_VIDEO_MAX_BYTES") || "262144000");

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

const extensions: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Video uploads are not configured on the server." }, 503);
  }

  if (!uploadsEnabled || !Number.isSafeInteger(maxUploadBytes) || maxUploadBytes <= 0) {
    return json({ error: "Long-form video uploads are not enabled on this server yet." }, 503);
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
    const user = authData.user;

    const { data: allowed, error: rateError } = await userClient.rpc(
      "consume_long_form_video_upload_limit",
    );
    if (rateError) return json({ error: "Upload service is not ready. Please try again later." }, 503);
    if (allowed !== true) return json({ error: "Upload limit reached. Try again in 10 minutes." }, 429);

    const body = await request.json();
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : null;
    const visibility = body?.visibility ?? "public";
    const contentType = typeof body?.content_type === "string" ? body.content_type.toLowerCase() : "";
    const declaredSize = body?.file_size_bytes;

    if (!title || title.length > 120) return json({ error: "Title must be 1–120 characters." }, 400);
    if (description !== null && (typeof description !== "string" || description.length > 2000)) {
      return json({ error: "Description must be at most 2,000 characters." }, 400);
    }
    if (!["public", "followers", "private"].includes(visibility)) {
      return json({ error: "Choose a valid video visibility." }, 400);
    }
    if (!extensions[contentType]) {
      return json({ error: "Supported formats are MP4, MOV, and WebM." }, 400);
    }
    if (!Number.isSafeInteger(declaredSize) || declaredSize <= 0 || declaredSize > maxUploadBytes) {
      return json({ error: `File size must be between 1 byte and ${maxUploadBytes} bytes.` }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("id").eq("id", user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ error: "Complete your MEEi profile before uploading." }, 403);

    const videoId = crypto.randomUUID();
    const objectPath = `${user.id}/${videoId}.${extensions[contentType]}`;
    const { error: insertError } = await admin.from("long_form_videos").insert({
      id: videoId,
      user_id: user.id,
      title,
      description,
      visibility,
      status: "uploading",
      original_storage_path: objectPath,
      mime_type: contentType,
      declared_size_bytes: declaredSize,
    });
    if (insertError) throw insertError;

    const { data: signed, error: signedError } = await admin.storage
      .from(bucket).createSignedUploadUrl(objectPath, { upsert: false });
    if (signedError || !signed?.token) {
      await admin.from("long_form_videos").delete().eq("id", videoId).eq("user_id", user.id);
      throw signedError || new Error("Could not create upload token.");
    }

    return json({
      video_id: videoId,
      bucket,
      path: objectPath,
      token: signed.token,
      content_type: contentType,
      status: "uploading",
      note: "Upload is private and cannot be played until trusted server-side media verification and processing are completed.",
    }, 201);
  } catch {
    // Never log JWTs, request bodies, signed tokens, or user media metadata.
    return json({ error: "Could not start the video upload. Please try again." }, 500);
  }
});
