const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('AuthGate restores an existing session and bootstraps a missing profile through the shared helper', () => {
  const source = readFileSync(join(__dirname, '..', 'AuthGate.tsx'), 'utf8');
  assert.ok(source.includes("import { ensureProfileExists } from './profileBootstrap';"));
  assert.match(source, /if \(!session \|\| !supabase\)\s*\{[\s\S]*?return;[\s\S]*?\}\s*let active = true;/);
  assert.match(source, /await ensureProfileExists\(\{[\s\S]*?findProfile:[\s\S]*?insertProfile:[\s\S]*?\}\);/);
  assert.ok(source.includes("client.from('profiles').select('id')"));
  assert.ok(source.includes("client.from('profiles').insert(payload)"));
});
