import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { WebhookReceiver } from "npm:livekit-server-sdk@2.20.1";
import { normalizeLiveKitWebhookEvent } from "../_shared/livekitWebhookPolicy.mjs";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const livekitApiKey = Deno.env.get("LIVEKIT_API_KEY") ?? "";
const livekitApiSecret = Deno.env.get("LIVEKIT_API_SECRET") ?? "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/webhook\+json(?:\s*;|$)/i.test(contentType)) {
    return json({ error: "Unsupported content type" }, 415);
  }

  if (!supabaseUrl || !serviceRoleKey || !livekitApiKey || !livekitApiSecret) {
    console.error("LiveKit webhook server configuration is incomplete.");
    return json({ error: "Webhook receiver is not configured." }, 500);
  }

  try {
    // Signature verification hashes the exact raw request body. Never parse/re-encode it first.
    const rawBody = await request.text();
    if (!rawBody || new TextEncoder().encode(rawBody).byteLength > 1_048_576) {
      return json({ error: "Invalid webhook body size." }, 413);
    }
    const authorization = request.headers.get("authorization") ?? "";
    const receiver = new WebhookReceiver(livekitApiKey, livekitApiSecret);
    const verifiedEvent = await receiver.receive(rawBody, authorization);
    const event = normalizeLiveKitWebhookEvent(verifiedEvent);

    if (event.ignored) {
      return json({ ok: true, ignored: true });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await admin.rpc("ingest_livekit_webhook_event", {
      p_event_id: event.eventId,
      p_event_name: event.eventName,
      p_room_name: event.roomName,
      p_participant_identity: event.participantIdentity,
      p_participant_sid: event.participantSid,
      p_event_created_at: new Date(event.createdAt * 1000).toISOString(),
    });
    if (error) {
      console.error("LiveKit webhook persistence failed:", error.message);
      return json({ error: "Webhook could not be recorded." }, 500);
    }

    return json({ ok: true, duplicate: data?.duplicate === true });
  } catch (error) {
    // Invalid signatures and malformed payloads are rejected; no client data is trusted.
    console.warn("LiveKit webhook verification or processing failed:", String(error));
    return json({ error: "Invalid LiveKit webhook." }, 401);
  }
});
