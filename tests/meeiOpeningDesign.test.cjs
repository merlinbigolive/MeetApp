const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const opening = readFileSync(join(__dirname, '..', 'MEEiOpeningScreen.tsx'), 'utf8');
const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const root = readFileSync(join(__dirname, '..', 'index.js'), 'utf8');

test('MEEi opening screen uses the approved full blue background and white branding', () => {
  assert.match(opening, /background:\s*'#1DA1F2'/);
  assert.match(opening, /MEEi/);
  assert.match(opening, /Social, Live, Fun/);
  assert.match(opening, /color:\s*COLORS\.white/);
  assert.match(opening, /gradientBottom:\s*'#0A66C2'/);
  assert.match(opening, /LinearGradient/);
  assert.match(opening, /letterSpacing:\s*2\.8/);
  assert.match(opening, /fontSize:\s*30/);
  assert.match(opening, /fontFamily:\s*'serif'/);
  assert.doesNotMatch(opening, /52\s*:\s*64/);
});

test('Gmail CTA is directly after the tagline and uses the multicolour Gmail mark', () => {
  const taglineIndex = opening.indexOf('Social, Live, Fun');
  const buttonIndex = opening.indexOf('styles.buttonAnimation');
  assert.ok(taglineIndex >= 0 && buttonIndex > taglineIndex);
  assert.match(opening, /marginTop: 14/);
  assert.match(opening, /Continue With Gmail/);
  assert.match(opening, /#4285F4/);
  assert.match(opening, /#EA4335/);
  assert.match(opening, /#34A853/);
  assert.match(opening, /#FBBC04/);
});

test('opening screen has no mascot, ambient orb, or circular background decoration', () => {
  assert.doesNotMatch(opening, /PersianCatMascot|kitten|ambientGlow|<Circle\b|<Ellipse\b/);
  assert.doesNotMatch(opening, /#4B26F5|#6E4CFF/);
});

test('Gmail OAuth flow remains connected and browser toolbar matches the approved blue', () => {
  assert.match(app, /provider:\s*'google'/);
  assert.match(app, /exchangeCodeForSession\(code\)/);
  assert.match(app, /fragmentText = browserResult\.url\.split\('#'\)/);
  assert.match(app, /sessionData\.session/);
  assert.match(opening, /Connecting to Google/);
  assert.match(app, /toolbarColor:\s*'#1DA1F2'/);
});


test('opening screen replaces rather than stacks with the legacy phone login screen', () => {
  assert.match(root, /openingState === 'visible' \? \([\s\S]*?<MEEiOpeningExperience/);
  assert.match(root, /: \([\s\S]*?<AuthGate><App \/><\/AuthGate>/);
  assert.match(app, /const \[openingVisible, setOpeningVisible\] = useState\(false\);/);
});

test('opening wordmark uses the same typography as in-app page titles', () => {
  assert.match(opening, /fontSize:\s*30/);
  assert.match(opening, /fontFamily:\s*'serif'/);
  assert.match(app, /pageTitle:\{color:C\.text,fontSize:30,fontWeight:'900',fontFamily:'serif',letterSpacing:2\.8\}/);
});
