const test = require('node:test');
const assert = require('node:assert/strict');
const { getVerticalVisibilityRatio } = require('../profileVideoVisibility');

test('reports fully and partially visible profile video rows', () => {
  assert.equal(getVerticalVisibilityRatio(100, 200, 0, 600), 1);
  assert.equal(getVerticalVisibilityRatio(500, 200, 0, 600), 0.5);
  assert.equal(getVerticalVisibilityRatio(550, 200, 600, 600), 0.75);
});

test('reports off-screen rows as not visible', () => {
  assert.equal(getVerticalVisibilityRatio(0, 200, 300, 600), 0);
  assert.equal(getVerticalVisibilityRatio(900, 200, 0, 600), 0);
});

test('fails closed for invalid geometry', () => {
  assert.equal(getVerticalVisibilityRatio(0, 0, 0, 600), 0);
  assert.equal(getVerticalVisibilityRatio(NaN, 200, 0, 600), 0);
  assert.equal(getVerticalVisibilityRatio(0, 200, 0, 0), 0);
});
