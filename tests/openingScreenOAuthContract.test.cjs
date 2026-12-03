const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('opening screen removes the circular backdrop and animates both text lines', () => {
  const source = readFileSync(join(__dirname, '..', 'MEEiOpeningScreen.tsx'), 'utf8');
  assert.doesNotMatch(source, /ambientGlow|borderRadius:\s*Math\.min\(width/);
  assert.match(source, /Animated\.Text[\s\S]*?MEEi/);
  assert.match(source, /Animated\.Text[\s\S]*?Social, Live, Gossip, Fun/);
  assert.match(source, /Animated\.loop/);
  assert.match(source, /Continue With Gmail/);
  assert.match(source, /#4B26F5/);
});

test('native Google OAuth uses PKCE and handles query or fragment callbacks', () => {
  const source = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
  const client = readFileSync(join(__dirname, '..', 'supabase.ts'), 'utf8');
  assert.match(client, /flowType:\s*'pkce'/);
  assert.match(source, /meetapp:\/\/auth\/callback/);
  assert.match(source, /readParam\(queryParams, 'code'\) \|\| readParam\(fragmentParams, 'code'\)/);
  assert.match(source, /exchangeCodeForSession\(code\)/);
  assert.match(source, /URL Configuration → Redirect URLs/);
});
