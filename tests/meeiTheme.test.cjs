const test = require('node:test');
const assert = require('node:assert/strict');
const {
  LIGHT_C,
  DARK_C,
  isAppearanceMode,
  resolveBasePalette,
} = require('../meeiTheme');

test('preserves the approved white default palette', () => {
  assert.equal(LIGHT_C.bg, '#FFFFFF');
  assert.equal(LIGHT_C.panel, '#FFFFFF');
  assert.equal(LIGHT_C.text, '#172B3A');
  assert.equal(LIGHT_C.pink, '#258FEA');
  assert.equal(LIGHT_C.subtleText, '#526B7D');
  assert.equal(LIGHT_C.accentSoft, '#EAF5FF');
  assert.equal(LIGHT_C.accentBorder, '#9DD6F4');
});

test('preserves the existing dark appearance palette', () => {
  assert.equal(DARK_C.bg, '#0B1420');
  assert.equal(DARK_C.panel, '#121F2D');
  assert.equal(DARK_C.text, '#EAF3FA');
  assert.equal(DARK_C.pink, '#49A9F5');
  assert.equal(DARK_C.subtleText, '#B7C7D5');
  assert.equal(DARK_C.accentSoft, '#1D3548');
  assert.equal(DARK_C.accentBorder, '#315A73');
});

test('system appearance follows the OS and defaults safely to light', () => {
  assert.equal(resolveBasePalette('system', 'dark'), DARK_C);
  assert.equal(resolveBasePalette('system', 'light'), LIGHT_C);
  assert.equal(resolveBasePalette('system', null), LIGHT_C);
  assert.equal(resolveBasePalette('system', undefined), LIGHT_C);
});

test('explicit light and dark choices override the OS appearance', () => {
  assert.equal(resolveBasePalette('light', 'dark'), LIGHT_C);
  assert.equal(resolveBasePalette('dark', 'light'), DARK_C);
});

test('accepts only supported persisted appearance values', () => {
  for (const value of ['system', 'light', 'dark']) assert.equal(isAppearanceMode(value), true);
  for (const value of [null, undefined, '', 'rainbow', 'premium', 'DARK', 1, {}]) {
    assert.equal(isAppearanceMode(value), false);
  }
});

test('base palettes are immutable to prevent accidental shared mutation', () => {
  assert.equal(Object.isFrozen(LIGHT_C), true);
  assert.equal(Object.isFrozen(DARK_C), true);
});

test('profile themes resolve to approved palettes and unknown themes fail back to white', () => {
  const { resolveProfileThemePalette } = require('../meeiTheme');
  const white = resolveProfileThemePalette('white');
  assert.equal(white.background, '#FFFFFF');
  assert.equal(white.text, '#172B3A');
  assert.equal(white.accent, '#258FEA');
  const green = resolveProfileThemePalette('snake-green-dark');
  assert.equal(green.background, '#06110A');
  assert.equal(green.accent, '#72BD58');
  const purple = resolveProfileThemePalette('purple');
  assert.equal(purple.background, '#13091D');
  assert.equal(purple.accent, '#C08BFF');
  const vip = resolveProfileThemePalette('vip-custom');
  assert.equal(vip.background, '#06182B');
  assert.equal(vip.accent, '#249BFF');
  assert.equal(resolveProfileThemePalette('untrusted-theme'), white);
});

test('profile theme palettes are immutable', () => {
  const { resolveProfileThemePalette } = require('../meeiTheme');
  for (const theme of ['white', 'snake-green-dark', 'purple', 'vip-custom']) {
    assert.equal(Object.isFrozen(resolveProfileThemePalette(theme)), true);
  }
});

test('Public User ID contrast follows the individual profile theme', () => {
  const { resolvePublicUserIdColor } = require('../meeiTheme');
  assert.equal(resolvePublicUserIdColor('white'), '#000000');
  assert.equal(resolvePublicUserIdColor('snake-green-dark'), '#FFFFFF');
  assert.equal(resolvePublicUserIdColor('purple'), '#FFFFFF');
  assert.equal(resolvePublicUserIdColor('vip-custom'), '#249BFF');
  assert.equal(resolvePublicUserIdColor('unknown-theme'), '#000000');
});
