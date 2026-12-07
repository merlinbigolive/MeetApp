const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PROFILE_MEDIA_GALLERY_LIMIT,
  canAddProfileMedia,
  getNextProfileMediaPosition,
} = require('../profileMediaGallery');

test('profile media gallery supports exactly four items', () => {
  assert.equal(PROFILE_MEDIA_GALLERY_LIMIT, 4);
  assert.equal(canAddProfileMedia(0), true);
  assert.equal(canAddProfileMedia(3), true);
  assert.equal(canAddProfileMedia(4), false);
});

test('gallery capacity rejects invalid counts', () => {
  for (const value of [-1, 1.5, NaN, Infinity, '3', null]) {
    assert.equal(canAddProfileMedia(value), false);
  }
});

test('next slot is the first available ordered position', () => {
  assert.equal(getNextProfileMediaPosition([]), 0);
  assert.equal(getNextProfileMediaPosition([0, 2]), 1);
  assert.equal(getNextProfileMediaPosition([0, 1, 3]), 2);
});

test('gallery returns full when all four positions are occupied', () => {
  assert.equal(getNextProfileMediaPosition([0, 1, 2, 3]), -1);
});

test('invalid and duplicate positions do not consume gallery slots', () => {
  assert.equal(getNextProfileMediaPosition([0, 0, -1, 9, '2']), 1);
});

test('repository migration expands the database slot check to four items', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase_profile_media_four_slot_gallery_migration.sql'), 'utf8');
  assert.match(sql, /drop constraint if exists profile_media_position_check/i);
  assert.match(sql, /check\s*\(position between 0 and 3\)/i);
  assert.match(sql, /do NOT apply to production without explicit approval/i);
});
