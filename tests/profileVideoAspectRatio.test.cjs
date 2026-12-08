const test = require('node:test');
const assert = require('node:assert/strict');
const { isLandscapeSixteenByNine } = require('../profileVideoAspectRatio');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');

test('Profile Videos accepts landscape 16:9 dimensions and rejects portrait or square media', () => {
  assert.equal(isLandscapeSixteenByNine(1920, 1080), true);
  assert.equal(isLandscapeSixteenByNine(1280, 720), true);
  assert.equal(isLandscapeSixteenByNine(170, 100), true);
  assert.equal(isLandscapeSixteenByNine(185, 100), true);
  assert.equal(isLandscapeSixteenByNine(169, 100), false);
  assert.equal(isLandscapeSixteenByNine(186, 100), false);
  assert.equal(isLandscapeSixteenByNine(1080, 1920), false);
  assert.equal(isLandscapeSixteenByNine(1, 1), false);
  assert.equal(isLandscapeSixteenByNine(0, 0), false);
  assert.equal(isLandscapeSixteenByNine(undefined, 1080), false);
});

test('Create rejects non-landscape video media when Videos category is selected', () => {
  assert.ok(app.includes("import { isLandscapeSixteenByNine } from './profileVideoAspectRatio';"));
  assert.ok(app.includes("createCategory === 'videos' && type === 'video' && !isLandscapeSixteenByNine(asset.width, asset.height)"));
  assert.ok(app.includes('Landscape video required'));
});
