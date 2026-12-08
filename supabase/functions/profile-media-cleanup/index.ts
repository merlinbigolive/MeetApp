import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WORKER_SECRET = Deno.env.get("MEEI_MEDIA_WORKER_SECRET")!;
const BUCKET = "usay-media";

function safeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}

function validPath(path: unknown, ownerId: unknown, kind: unknown): path is string {
  if (typeof path !== "string" || typeof ownerId !== "string" || typeof kind !== "string") return false;
  if (!["avatar", "cover", "post"].includes(kind)) return false;
  if (path.length > 240 || path.includes("..") || path.startsWith("/") || path.includes("\\")) return false;
  const escapedOwner = ownerId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Accept server-generated UUID filenames and legacy timestamp-random names.\n  // Both remain constrained to the exact owner/kind folder and a basename-only grammar.\n  const pattern = new RegExp("^" + escapedOwner + "/" + kind + "/(?:[0-9a-f-]{36}|[0-9]{10,16}-[a-z0-9]{4,12})\\.(jpg|png|webp|heic|mp4|mov|webm)$", "i");
  return pattern.test(path);
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!WORKER_SECRET || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return new Response("Worker is not configured", { status: 503 });
  }
  const supplied = request.headers.get("x-meei-worker-secret") ?? "";
  if (!safeEqual(supplied, WORKER_SECRET)) return new Response("Unauthorized", { status: 401 });

  const client = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: work, error: claimError } = await client.rpc("claim_profile_media_cleanup_batch", { p_limit: 25 });
  if (claimError) {
    console.error("profile media cleanup claim failed", { code: claimError.code });
    return new Response("Could not claim cleanup work", { status: 500 });
  }

  const results: Array<{ work_type: string; outcome: string }> = [];
  for (const item of Array.isArray(work) ? work : []) {
    const workType = item?.work_type;
    const workId = item?.work_id;
    const path = item?.storage_path;
    const ownerId = item?.owner_id;
    const kind = item?.media_kind;

    if (!["cleanup_job", "upload_intent"].includes(workType) ||
        typeof workId !== "string" || !validPath(path, ownerId, kind)) {
      console.error("profile media cleanup rejected malformed work item", { workType, workId });
      if (typeof workId === "string" && ["cleanup_job", "upload_intent"].includes(workType)) {
        await client.rpc("finish_profile_media_cleanup_work", {
          p_work_type: workType, p_work_id: workId, p_success: false, p_error: "Rejected malformed worker path",
        });
      }
      results.push({ work_type: String(workType ?? "unknown"), outcome: "rejected" });
      continue;
    }

    const { data: referenced, error: referenceError } = await client.rpc("profile_media_path_is_referenced", {
      p_storage_path: path,
    });
    if (referenceError || referenced === true) {
      const message = referenceError ? "Reference safety check failed; object was not deleted" : "Path is still referenced; object was not deleted";
      await client.rpc("finish_profile_media_cleanup_work", {
        p_work_type: workType, p_work_id: workId, p_success: false, p_error: message,
      });
      results.push({ work_type: workType, outcome: "skipped_reference_check" });
      continue;
    }

    const { error: deleteError } = await client.storage.from(BUCKET).remove([path]);
    const { error: finishError } = await client.rpc("finish_profile_media_cleanup_work", {
      p_work_type: workType,
      p_work_id: workId,
      p_success: !deleteError,
      p_error: deleteError ? "Storage deletion failed: " + deleteError.message : null,
    });
    if (finishError) {
      console.error("profile media cleanup completion update failed", { workId, code: finishError.code });
      results.push({ work_type: workType, outcome: "completion_update_failed" });
    } else {
      results.push({ work_type: workType, outcome: deleteError ? "retry_scheduled_or_dead_lettered" : "deleted" });
    }
  }

  return Response.json({ claimed: results.length, results });
});
