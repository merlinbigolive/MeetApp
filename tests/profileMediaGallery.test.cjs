const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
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


test('active gallery page resolves after drag release and clamps to available media', () => {
  const { getActiveProfileMediaIndex } = require('../profileMediaGallery');
  assert.equal(getActiveProfileMediaIndex(0, 400, 4), 0);
  assert.equal(getActiveProfileMediaIndex(401, 400, 4), 1);
  assert.equal(getActiveProfileMediaIndex(1600, 400, 4), 3);
  assert.equal(getActiveProfileMediaIndex(9999, 400, 4), 3);
});

test('active gallery page safely handles invalid measurements and empty media', () => {
  const { getActiveProfileMediaIndex } = require('../profileMediaGallery');
  assert.equal(getActiveProfileMediaIndex(200, 0, 3), 0);
  assert.equal(getActiveProfileMediaIndex(NaN, 400, 3), 0);
  assert.equal(getActiveProfileMediaIndex(0, 400, 0), -1);
});


test('profile gallery clamps the active slide when available media count changes', () => {
  assert.match(appSource, /setActiveIndex\(current => available\.length \? Math\.min\(Math\.max\(current, 0\), available\.length - 1\) : 0\)/);
});
