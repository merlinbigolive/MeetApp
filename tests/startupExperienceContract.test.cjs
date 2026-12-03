const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const appConfig = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
const entry = readFileSync(join(root, 'index.js'), 'utf8');
const opening = readFileSync(join(root, 'MEEiOpeningScreen.tsx'), 'utf8');
const authGate = readFileSync(join(root, 'AuthGate.tsx'), 'utf8');

test('Android native launch splash matches the MEEi opening background', () => {
  assert.equal(appConfig.expo.splash.backgroundColor, '#4B26F5');
});

test('startup renders the welcome experience before mounting the authenticated app tree', () => {
  assert.match(entry, /openingVisible\s*\?\s*\(/);
  assert.match(entry, /<MEEiOpeningExperience/);
  assert.match(entry, /<AuthGate><App\s*\/><\/AuthGate>/);
  assert.doesNotMatch(entry, /<AuthGate><App\s*\/><\/AuthGate>\s*\n\s*\{openingVisible/);
});

test('opening elements enter progressively without changing the approved Gmail button', () => {
  assert.match(opening, /buttonOpacity/);
  assert.match(opening, /Animated\.delay\(760\)/);
  assert.match(opening, /Social, Live, Gossip, Fun/);
  assert.match(opening, /Continue With Gmail/);
  assert.match(opening, /#4B26F5/);
});

test('returning-user initialization uses the same branded splash background', () => {
  assert.match(authGate, /Getting things ready\.\.\./);
  assert.match(authGate, /backgroundColor: '#4B26F5'/);
  assert.match(authGate, /<Text style=\{styles\.brand\}>MEEi<\/Text>/);
});
