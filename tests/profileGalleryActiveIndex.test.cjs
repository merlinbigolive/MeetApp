const test = require('node:test');
const assert = require('node:assert/strict');
const { getProfileGalleryActiveIndex } = require('../profileGalleryActiveIndex');

test('selects the settled page using the nearest full-width page', () => {
  assert.equal(getProfileGalleryActiveIndex(0, 400, 4), 0);
  assert.equal(getProfileGalleryActiveIndex(399, 400, 4), 1);
  assert.equal(getProfileGalleryActiveIndex(800, 400, 4), 2);
});

test('clamps overscroll to the first and last gallery slots', () => {
  assert.equal(getProfileGalleryActiveIndex(-100, 400, 4), 0);
  assert.equal(getProfileGalleryActiveIndex(9999, 400, 4), 3);
});

test('rejects invalid dimensions and item counts', () => {
  assert.equal(getProfileGalleryActiveIndex(0, 0, 4), -1);
  assert.equal(getProfileGalleryActiveIndex(NaN, 400, 4), -1);
  assert.equal(getProfileGalleryActiveIndex(0, 400, 0), -1);
  assert.equal(getProfileGalleryActiveIndex(0, 400, 2.5), -1);
});


const { clampProfileGalleryActiveIndex } = require('../profileGalleryActiveIndex');

test('clamps the active gallery page after an item is removed', () => {
  assert.equal(clampProfileGalleryActiveIndex(3, 3), 2);
  assert.equal(clampProfileGalleryActiveIndex(2, 3), 2);
  assert.equal(clampProfileGalleryActiveIndex(0, 0), -1);
});

test('preserves the swipe-in-progress sentinel while gallery size changes', () => {
  assert.equal(clampProfileGalleryActiveIndex(-1, 4), -1);
  assert.equal(clampProfileGalleryActiveIndex(-1, 2), -1);
});

test('normalizes invalid active indexes safely', () => {
  assert.equal(clampProfileGalleryActiveIndex(NaN, 3), 0);
  assert.equal(clampProfileGalleryActiveIndex(1, -1), -1);
});
