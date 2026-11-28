  assert.match(migration, /return v_count <= 3/i);
  assert.match(migration, /interval '10 minutes'/i);
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const migration = readFileSync(join(__dirname, '..', 'supabase_long_form_profile_videos_setup.sql'), 'utf8');
const edge = readFileSync(join(__dirname, '..', 'supabase', 'functions', 'long-form-video-upload-intent', 'index.ts'), 'utf8');
const design = readFileSync(join(__dirname, '..', 'docs', 'MEEI_LONG_FORM_PROFILE_VIDEOS_DESIGN.md'), 'utf8');

test('long-form videos use an isolated private bucket and dedicated table', () => {
  assert.match(migration, /create table if not exists public\.long_form_videos/i);
  assert.match(migration, /'meei-long-form-videos',[\s\S]*?false,[\s\S]*?null/i);
  assert.match(migration, /public = false/i);
  assert.match(migration, /262144000/);
  assert.match(edge, /262144000/);
  assert.doesNotMatch(migration, /bucket_id\s*=\s*'usay-media'/i);
  assert.doesNotMatch(migration, /alter table public\.(posts|profile_media)/i);
  assert.match(migration, /grant select on public\.long_form_videos to authenticated/i);
  assert.match(migration, /No authenticated INSERT\/UPDATE\/DELETE policy/i);
});

test('ready records require verified landscape media no longer than 15 minutes', () => {
  assert.match(migration, /duration_ms is not null/i);
  assert.match(migration, /duration_ms between 1 and 900000/i);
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
