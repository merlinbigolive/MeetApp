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
