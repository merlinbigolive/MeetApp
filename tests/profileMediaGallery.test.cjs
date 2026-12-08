const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PROFILE_MEDIA_GALLERY_LIMIT,
  canAddProfileMedia,
  getNextProfileMediaPosition,
} = require('../profileMediaGallery');

test('profile media gallery supports exactly three items', () => {
  assert.equal(PROFILE_MEDIA_GALLERY_LIMIT, 3);
  assert.equal(canAddProfileMedia(0), true);
  assert.equal(canAddProfileMedia(2), true);
  assert.equal(canAddProfileMedia(3), false);
});

test('gallery capacity rejects invalid counts', () => {
  for (const value of [-1, 1.5, NaN, Infinity, '3', null]) {
    assert.equal(canAddProfileMedia(value), false);
  }
});

test('next slot is the first available ordered position', () => {
  assert.equal(getNextProfileMediaPosition([]), 0);
  assert.equal(getNextProfileMediaPosition([0, 2]), 1);
  assert.equal(getNextProfileMediaPosition([0, 1]), 2);
});

test('gallery returns full when all three positions are occupied', () => {
  assert.equal(getNextProfileMediaPosition([0, 1, 2]), -1);
});

test('invalid and duplicate positions do not consume gallery slots', () => {
  assert.equal(getNextProfileMediaPosition([0, 0, -1, 9, '2']), 1);
});

test('repository migrations retain the approved three-item database limit', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const gallerySql = fs.readFileSync(path.join(__dirname, '..', 'supabase_profile_media_four_slot_gallery_migration.sql'), 'utf8');
  const legacySql = fs.readFileSync(path.join(__dirname, '..', 'supabase_profile_media_four_slots_migration.sql'), 'utf8');
  for (const sql of [gallerySql, legacySql]) {
    assert.match(sql, /check\s*\(position between 0 and 2\)/i);
    assert.match(sql, /do NOT apply to production without explicit approval/i);
    assert.match(sql, /raise exception/i);
  }
});
