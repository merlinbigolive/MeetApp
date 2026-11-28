const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_long_form_profile_videos_setup.sql'), 'utf8');
const edge = readFileSync(join(__dirname, '..', 'supabase', 'functions', 'long-form-video-upload-intent', 'index.ts'), 'utf8');
const playback = readFileSync(join(__dirname, '..', 'supabase', 'functions', 'long-form-video-playback-url', 'index.ts'), 'utf8');
const design = readFileSync(join(__dirname, '..', 'docs', 'MEEI_LONG_FORM_PROFILE_VIDEOS_DESIGN.md'), 'utf8');
const worker = readFileSync(join(__dirname, '..', 'workers', 'long-form-video', 'index.mjs'), 'utf8');

test('long-form videos use an isolated private bucket and dedicated table', () => {
  assert.match(migration, /create table if not exists public\.long_form_videos/i);
  assert.match(migration, /'meei-long-form-videos',[\s\S]*?false,[\s\S]*?209715200/i);
  assert.match(migration, /public = false/i);
  assert.match(migration, /209715200/);
  assert.match(migration, /file_size_limit = excluded\.file_size_limit/i);
  assert.match(edge, /209715200/);
  assert.match(design, /720p: 100 MiB \(104,857,600 bytes\)/);
  assert.match(design, /1080p: 200 MiB \(209,715,200 bytes\)/);
  assert.match(design, /up to 720 pixels high is limited to 100 MiB/i);
  assert.match(design, /up to 1080 pixels high is limited to 200 MiB/i);
  assert.doesNotMatch(migration, /bucket_id\s*=\s*'usay-media'/i);
  assert.doesNotMatch(migration, /alter table public\.(posts|profile_media)/i);
  assert.match(migration, /grant select on public\.long_form_videos to authenticated/i);
  assert.match(migration, /No authenticated INSERT\/UPDATE\/DELETE policy/i);
});

test('ready records require verified landscape media no longer than 15 minutes', () => {
  assert.match(migration, /duration_ms is not null/i);
  assert.match(migration, /duration_ms between 1 and 900000/i);
  assert.match(migration, /declared_size_bytes between 1 and 209715200/i);
  assert.match(migration, /height <= 1080/i);
  assert.match(migration, /processing_started_at timestamptz/i);
  assert.match(migration, /width is not null/i);
  assert.match(migration, /height is not null/i);
  assert.match(migration, /width > height/i);
  assert.match(migration, /playback_storage_path is not null/i);
  assert.match(migration, /thumbnail_storage_path is not null/i);
});

test('only visible ready videos can be read by non-owners, with private and block checks', () => {
  assert.match(migration, /status = 'ready'/i);
  assert.match(migration, /owner_profile\.is_private = false/i);
  assert.match(migration, /public\.is_blocked_for_current_user\(user_id\)/i);
  assert.match(migration, /f\.follower_id = auth\.uid\(\)/i);
  assert.match(migration, /revoke all on public\.long_form_videos from public, anon, authenticated/i);
});

test('upload intent authenticates the session and never accepts client duration or dimensions', () => {
  assert.match(edge, /auth\.getUser\(token\)/);
  assert.match(edge, /consume_long_form_video_upload_limit/);
  assert.match(edge, /createSignedUploadUrl/);
  assert.match(edge, /MEEI_LONG_VIDEO_UPLOADS_ENABLED/);
  assert.match(edge, /MEEI_LONG_VIDEO_MAX_BYTES/);
  assert.match(edge, /!uploadsEnabled/);
  assert.match(edge, /Long-form video uploads are not enabled on this server yet/);
  assert.match(edge, /video\/mp4[\s\S]*video\/quicktime[\s\S]*video\/webm/);
  assert.doesNotMatch(edge, /duration_ms|\bwidth\b|\bheight\b/);
  assert.match(edge, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edge, /never log JWTs/i);
});

test('design keeps the list one-video-per-row and processing worker as a release gate', () => {
  assert.match(design, /one-video-per-row/i);
  assert.match(design, /trusted processing worker/i);
  assert.match(design, /No paid service is authorized/i);
});

test('playback URL issuance authenticates and checks viewer visibility through RLS', () => {
  assert.match(migration, /consume_long_form_video_playback_limit/i);
  assert.match(migration, /return v_count <= 60/i);
  assert.match(migration, /security invoker/i);
  assert.doesNotMatch(migration, /security definer/i);
  assert.match(migration, /long_form_playback_limit_self_update/i);
  assert.match(migration, /long_form_upload_limit_self_update/i);
  assert.match(playback, /auth\.getUser\(token\)/);
  assert.match(playback, /consume_long_form_video_playback_limit/);
  assert.match(playback, /\.eq\("status", "ready"\)/);
  assert.match(playback, /\.from\("long_form_videos"\)/);
  assert.match(playback, /createSignedUrl\(video\.playback_storage_path, signedUrlTtlSeconds\)/);
  assert.ok(playback.includes("const signedUrlTtlSeconds = 30 * 60;"));
  assert.doesNotMatch(playback, /body\.user_id|body\.storage_path|body\.playback_storage_path/);
});

test('worker streams source and rendition files and reaps stale jobs', () => {
  assert.match(worker, /Readable\.fromWeb\(response\.body\)/);
  assert.match(worker, /createReadStream\(filePath\)/);
  assert.match(worker, /processing_started_at/);
  assert.match(worker, /reapStaleProcessing/);
  assert.match(worker, /deleteObject\(playbackPath\)/);
  assert.match(worker, /processing_lease_expired/);
  assert.match(worker, /processed_rendition_exceeds_quality_size_limit/);
  assert.match(worker, /deleteObject\(row\.original_storage_path\)/);
  assert.doesNotMatch(worker, /response\.arrayBuffer\(\).*source/i);
});
