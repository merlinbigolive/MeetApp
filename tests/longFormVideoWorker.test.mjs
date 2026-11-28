import test from "node:test";
import assert from "node:assert/strict";
import {
  MiB,
  MAX_DURATION_SECONDS,
  MAX_720P_BYTES,
  MAX_1080P_BYTES,
  validateMediaMetadata,
  getTranscodeSettings,
  getDisplayDimensions,
  validateUploadedSize,
} from "../workers/long-form-video/index.mjs";

test("accepts 720p up to 100 MiB", () => {
  assert.equal(validateMediaMetadata({
    sizeBytes: MAX_720P_BYTES,
    durationSeconds: 900,
    width: 1280,
    height: 720,
  }).tier, "720p");
  assert.throws(() => validateMediaMetadata({
    sizeBytes: MAX_720P_BYTES + 1,
    durationSeconds: 900,
    width: 1280,
    height: 720,
  }), /720p_file_size_limit_exceeded/);
});

test("accepts 1080p up to 200 MiB", () => {
  assert.equal(validateMediaMetadata({
    sizeBytes: MAX_1080P_BYTES,
    durationSeconds: 900,
    width: 1920,
    height: 1080,
  }).tier, "1080p");
  assert.throws(() => validateMediaMetadata({
    sizeBytes: MAX_1080P_BYTES + 1,
    durationSeconds: 900,
    width: 1920,
    height: 1080,
  }), /1080p_file_size_limit_exceeded/);
});

test("rejects portrait, square, over-1080p and videos longer than 15 minutes", () => {
  const base = { sizeBytes: 10 * MiB, durationSeconds: 60, width: 1280, height: 720 };
  assert.throws(() => validateMediaMetadata({ ...base, width: 720, height: 720 }), /landscape_video_required/);
  assert.throws(() => validateMediaMetadata({ ...base, width: 720, height: 1280 }), /landscape_video_required/);
  assert.throws(() => validateMediaMetadata({ ...base, width: 2560, height: 1440 }), /resolution_above_1080p/);
  assert.throws(() => validateMediaMetadata({ ...base, durationSeconds: MAX_DURATION_SECONDS + 0.01 }), /duration_limit_exceeded/);
});

test("rejects invalid size and duration metadata", () => {
  assert.throws(() => validateMediaMetadata({ sizeBytes: 0, durationSeconds: 10, width: 1280, height: 720 }), /invalid_file_size/);
  assert.throws(() => validateMediaMetadata({ sizeBytes: 10, durationSeconds: 0, width: 1280, height: 720 }), /duration_limit_exceeded/);
});

test("uses the approved tier-specific video and audio bitrate settings", () => {
  assert.deepEqual(getTranscodeSettings("720p"), {
    targetHeight: 720,
    videoBitrate: "600k",
    maxVideoBitrate: "700k",
    bufferSize: "1400k",
    audioBitrate: "64k",
  });
  assert.deepEqual(getTranscodeSettings("1080p"), {
    targetHeight: 1080,
    videoBitrate: "1300k",
    maxVideoBitrate: "1500k",
    bufferSize: "2600k",
    audioBitrate: "96k",
  });
  assert.throws(() => getTranscodeSettings("4k"), /unsupported_transcode_tier/);
});

test("rejects uploaded objects whose actual byte size differs from the declared size", () => {
  assert.equal(validateUploadedSize(1024, 1024), 1024);
  assert.throws(() => validateUploadedSize(1025, 1024), /source_file_size_mismatch/);
  assert.throws(() => validateUploadedSize(0, 0), /source_file_size_mismatch/);
  assert.throws(() => validateUploadedSize(1024, Number.NaN), /source_file_size_mismatch/);
});

test("uses display orientation when rotation metadata is present", () => {
  assert.deepEqual(getDisplayDimensions({ width: 1920, height: 1080, rotation: 90 }), {
    width: 1080,
    height: 1920,
  });
  assert.deepEqual(getDisplayDimensions({ width: 1920, height: 1080, rotation: -90 }), {
    width: 1080,
    height: 1920,
  });
  assert.deepEqual(getDisplayDimensions({ width: 1920, height: 1080, rotation: 180 }), {
    width: 1920,
    height: 1080,
  });
});
