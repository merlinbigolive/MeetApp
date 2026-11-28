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
