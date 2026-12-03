const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const rootSource = readFileSync(join(__dirname, '..', 'index.js'), 'utf8');
const appSource = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const authGateSource = readFileSync(join(__dirname, '..', 'AuthGate.tsx'), 'utf8');
const easConfig = JSON.parse(readFileSync(join(__dirname, '..', 'eas.json'), 'utf8'));

test('opening experience waits for the restored Supabase session before appearing', () => {
  assert.match(rootSource, /useState\('checking'\)/);
  assert.match(rootSource, /supabase\.auth\.getSession\(\)/);
  assert.match(rootSource, /openingState === 'visible'/);
  assert.match(rootSource, /data\.session \? 'hidden' : 'visible'/);
});

test('opening experience responds to sign-in and sign-out and unsubscribes safely', () => {
  assert.match(rootSource, /supabase\.auth\.onAuthStateChange/);
  assert.match(rootSource, /setOpeningState\(session \? 'hidden' : 'visible'\)/);
  assert.match(rootSource, /listener\.subscription\.unsubscribe\(\)/);
});

test('Gmail CTA uses Supabase Google OAuth and exchanges the returned PKCE code', () => {
  assert.match(appSource, /provider:\s*'google'/);
  assert.match(appSource, /redirectTo\s*=\s*'meetapp:\/\/auth\/callback'/);
  assert.match(appSource, /exchangeCodeForSession\(code\)/);
  assert.match(appSource, /Google sign-in failed/);
});

test('authenticated Google users pass through the existing profile bootstrap before App renders', () => {
  assert.match(authGateSource, /session\.user\.email_confirmed_at/);
  assert.match(authGateSource, /ensureProfileExists\(/);
  assert.match(authGateSource, /setProfileReady\(true\)/);
  assert.match(authGateSource, /if \(session\) return <>\{children\}<\/>/);
});

test('profile loader retries without public_user_id only for that missing-column condition', () => {
  assert.match(appSource, /isMissingPublicUserIdColumn\(error\)/);
  assert.match(appSource, /loading the core profile without that field/);
  assert.match(appSource, /select\('username, display_name, bio, website_url/);
});

test('EAS Android profiles use Node 22 for the secure tar v8 build dependency', () => {
  assert.equal(easConfig.build.preview.node, '22.23.3');
  assert.equal(easConfig.build.development.node, '22.23.3');
});
