import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export const MiB = 1024 * 1024;
export const MAX_DURATION_SECONDS = 15 * 60;
export const MAX_720P_BYTES = 100 * MiB;
export const MAX_1080P_BYTES = 200 * MiB;

export function validateMediaMetadata({ sizeBytes, durationSeconds, width, height }) {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    throw new Error("invalid_file_size");
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > MAX_DURATION_SECONDS) {
    throw new Error("duration_limit_exceeded");
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= height || height <= 0) {
    throw new Error("landscape_video_required");
  }
  if (height > 1080) throw new Error("resolution_above_1080p");
  const maxBytes = height <= 720 ? MAX_720P_BYTES : MAX_1080P_BYTES;
  if (sizeBytes > maxBytes) throw new Error(height <= 720 ? "720p_file_size_limit_exceeded" : "1080p_file_size_limit_exceeded");
  return { maxBytes, tier: height <= 720 ? "720p" : "1080p" };
}

export function validateUploadedSize(actualBytes, declaredBytes) {
  if (!Number.isSafeInteger(actualBytes) || actualBytes <= 0 ||
      !Number.isSafeInteger(declaredBytes) || declaredBytes <= 0 ||
      actualBytes !== declaredBytes) {
    throw new Error("source_file_size_mismatch");
  }
  return actualBytes;
}

export function getDisplayDimensions({ width, height, rotation = 0 }) {
  const parsedRotation = Number(rotation);
  const safeRotation = Number.isFinite(parsedRotation) ? parsedRotation : 0;
  const degrees = ((safeRotation % 360) + 360) % 360;
  return degrees === 90 || degrees === 270
    ? { width: height, height: width }
    : { width, height };
}

export function getTranscodeSettings(tier) {
  if (tier === "720p") {
    return {
      targetHeight: 720,
      videoBitrate: "600k",
      maxVideoBitrate: "700k",
      bufferSize: "1400k",
      audioBitrate: "64k",
    };
  }
  if (tier === "1080p") {
    return {
      targetHeight: 1080,
      videoBitrate: "1300k",
      maxVideoBitrate: "1500k",
      bufferSize: "2600k",
      audioBitrate: "96k",
    };
  }
  throw new Error("unsupported_transcode_tier");
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const BUCKET = "meei-long-form-videos";
const POLL_MS = Math.max(1000, Number(process.env.WORKER_POLL_MS || 5000));
const STALE_PROCESSING_MS = 2 * 60 * 60 * 1000;
const MAX_SOURCE_BYTES = MAX_1080P_BYTES;

async function api(path, init = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(60_000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`supabase_http_${response.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

async function storageRequest(path, init = {}) {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(10 * 60_000),
  });
  if (!response.ok) throw new Error(`storage_http_${response.status}`);
  return response;
}

function run(binary, args, timeoutMs = 10 * 60_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
    child.on("error", (error) => { clearTimeout(timer); reject(error); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${binary}_failed_${code}: ${stderr.slice(-500)}`));
    });
  });
}

async function probe(inputPath) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-protocol_whitelist", "file,pipe", "-select_streams", "v:0",
    "-show_entries", "stream=codec_name,width,height:stream_side_data=rotation:format=duration,format_name",
    "-of", "json", inputPath,
  ], 60_000);
  const parsed = JSON.parse(stdout);
  const stream = parsed.streams?.[0];
  if (!stream) throw new Error("video_stream_missing");
  const durationSeconds = Number(parsed.format?.duration);
  const rawWidth = Number(stream.width);
  const rawHeight = Number(stream.height);
  const rotation = Number(stream.side_data_list?.find((item) => item.rotation !== undefined)?.rotation ?? stream.tags?.rotate ?? 0);
  const { width, height } = getDisplayDimensions({ width: rawWidth, height: rawHeight, rotation });
  const formatName = String(parsed.format?.format_name || "");
  if (!/(^|,)(mov|mp4|matroska|webm)(,|$)/.test(formatName)) throw new Error("unsupported_video_container");
  if (!["h264", "hevc", "vp9", "av1", "mpeg4"].includes(stream.codec_name)) {
    throw new Error("unsupported_video_codec");
  }
  return { durationSeconds, width, height, codec: stream.codec_name, formatName };
}

async function downloadOriginal(row, targetPath) {
  const objectPath = row.original_storage_path.split("/").map(encodeURIComponent).join("/");
  const response = await storageRequest(objectPath);
  if (!response.body) throw new Error("source_download_body_missing");
  let receivedBytes = 0;
  const byteGuard = new Transform({
    transform(chunk, _encoding, callback) {
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_SOURCE_BYTES) {
        callback(new Error("source_file_exceeds_200_mib"));
        return;
      }
      callback(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body), byteGuard, createWriteStream(targetPath, { flags: "wx" }));
  return receivedBytes;
}

async function uploadFile(objectPath, filePath, contentType) {
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const fileInfo = await stat(filePath);
  const response = await storageRequest(encodedPath, {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(fileInfo.size),
      "x-upsert": "true",
    },
    body: createReadStream(filePath),
    duplex: "half",
  });
  await response.arrayBuffer();
}

async function deleteObject(objectPath) {
  if (!objectPath) return;
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodedPath}`, {
    method: "DELETE",
    headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok && response.status !== 404) throw new Error(`storage_delete_http_${response.status}`);
  await response.arrayBuffer();
}

async function processRow(row) {
  const workDir = await mkdtemp(join(tmpdir(), "meei-video-"));
  const inputPath = join(workDir, "source.bin");
  const outputPath = join(workDir, "playback.mp4");
  const thumbnailPath = join(workDir, "thumbnail.jpg");
  const playbackPath = `${row.user_id}/${row.id}/playback.mp4`;
  const posterPath = `${row.user_id}/${row.id}/thumbnail.jpg`;
  try {
    const actualBytes = await downloadOriginal(row, inputPath);
    validateUploadedSize(actualBytes, Number(row.declared_size_bytes));
    const metadata = await probe(inputPath);
    const tier = validateMediaMetadata({
      sizeBytes: actualBytes,
      durationSeconds: metadata.durationSeconds,
      width: metadata.width,
      height: metadata.height,
    });

    const settings = getTranscodeSettings(tier.tier);
    await run("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "file,pipe", "-y", "-i", inputPath,
      "-map", "0:v:0", "-map", "0:a?",
      "-vf", `scale=-2:min(${settings.targetHeight},ih)`,
      "-c:v", "libx264", "-preset", "veryfast", "-b:v", settings.videoBitrate,
      "-maxrate", settings.maxVideoBitrate, "-bufsize", settings.bufferSize,
      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", settings.audioBitrate,
      "-movflags", "+faststart", outputPath,
    ]);
    const renditionBytes = (await stat(outputPath)).size;
    if (renditionBytes <= 0 || renditionBytes > tier.maxBytes) {
      throw new Error("processed_rendition_exceeds_quality_size_limit");
    }

    await run("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "file,pipe", "-y", "-ss", "0",
      "-i", outputPath, "-frames:v", "1", "-vf", "scale=1280:-2",
      "-q:v", "3", thumbnailPath,
    ]);

    await uploadFile(playbackPath, outputPath, "video/mp4");
    await uploadFile(posterPath, thumbnailPath, "image/jpeg");

    const result = await api(
      `long_form_videos?id=eq.${encodeURIComponent(row.id)}&status=eq.processing`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          status: "ready",
          duration_ms: Math.round(metadata.durationSeconds * 1000),
          width: metadata.width,
          height: metadata.height,
          playback_storage_path: playbackPath,
          thumbnail_storage_path: posterPath,
          failure_reason: null,
          updated_at: new Date().toISOString(),
        }),
      },
    );
    if (!Array.isArray(result) || result.length !== 1) {
      throw new Error("ready_state_finalize_conflict");
    }
    console.log(JSON.stringify({ event: "video_ready", video_id: row.id, tier: tier.tier }));
  } catch (error) {
    const reason = String(error?.message || "processing_failed").slice(0, 180);
    await Promise.allSettled([deleteObject(row.original_storage_path), deleteObject(playbackPath), deleteObject(posterPath)]);
    await api(`long_form_videos?id=eq.${encodeURIComponent(row.id)}&status=eq.processing`, {
      method: "PATCH",
      body: JSON.stringify({ status: "failed", failure_reason: reason, updated_at: new Date().toISOString() }),
    }).catch(() => {});
    console.error(JSON.stringify({ event: "video_failed", video_id: row.id, reason }));
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

async function hasUploadedObject(objectPath) {
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${encodedPath}`, {
    method: "HEAD",
    headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`storage_head_http_${response.status}`);
  return true;
}

async function reapStaleProcessing() {
  const cutoff = new Date(Date.now() - STALE_PROCESSING_MS).toISOString();
  const staleRows = await api(
    `long_form_videos?select=id,original_storage_path,playback_storage_path,thumbnail_storage_path&status=eq.processing&processing_started_at=lt.${encodeURIComponent(cutoff)}&limit=25`,
  );
  if (!Array.isArray(staleRows) || staleRows.length === 0) return;

  for (const row of staleRows) {
    const failed = await api(
      `long_form_videos?id=eq.${encodeURIComponent(row.id)}&status=eq.processing&processing_started_at=lt.${encodeURIComponent(cutoff)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          status: "failed",
          failure_reason: "processing_lease_expired",
          updated_at: new Date().toISOString(),
        }),
      },
    );
    if (Array.isArray(failed) && failed.length === 1) {
      await Promise.allSettled([
        deleteObject(row.original_storage_path),
        deleteObject(row.playback_storage_path),
        deleteObject(row.thumbnail_storage_path),
      ]);
      console.log(JSON.stringify({ event: "video_stale_job_reaped", video_id: row.id }));
    }
  }
}

async function claimNext() {
  const rows = await api("long_form_videos?select=id,user_id,original_storage_path,declared_size_bytes,status&status=eq.uploading&order=created_at.asc&limit=20");
  if (!Array.isArray(rows) || rows.length === 0) return null;
  for (const row of rows) {
    // Signed uploads create the row before the client finishes sending bytes.
    // Do not claim a job until Storage confirms the complete object exists.
    if (!await hasUploadedObject(row.original_storage_path)) continue;
    const claimed = await api(
      `long_form_videos?id=eq.${encodeURIComponent(row.id)}&status=eq.uploading`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ status: "processing", processing_started_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
      },
    );
    if (Array.isArray(claimed) && claimed.length === 1) return claimed[0];
  }
  return null;
}

export async function startWorker() {
  requiredEnv("SUPABASE_URL");
  requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
  console.log(JSON.stringify({ event: "worker_started", poll_ms: POLL_MS }));
  while (true) {
    try {
      await reapStaleProcessing();
      const row = await claimNext();
      if (row) await processRow(row);
      else await sleep(POLL_MS);
    } catch (error) {
      console.error(JSON.stringify({ event: "worker_loop_error", reason: String(error?.message || error).slice(0, 200) }));
      await sleep(POLL_MS);
    }
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  startWorker().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
