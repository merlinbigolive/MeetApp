const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const entry = readFileSync(join(root, 'index.js'), 'utf8');
const polyfill = readFileSync(join(root, 'cryptoPolyfill.ts'), 'utf8');
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('secure Expo crypto polyfill is initialized before the app and Supabase modules', () => {
  assert.match(entry, /^import ['"]\.\/cryptoPolyfill['"];?/);
  assert.ok(entry.indexOf("import './cryptoPolyfill'") < entry.indexOf("from 'expo'"));
  assert.ok(entry.indexOf("import './cryptoPolyfill'") < entry.indexOf("from './App'"));
});

test('Supabase PKCE receives cryptographically secure getRandomValues from Expo Crypto', () => {
  assert.match(polyfill, /import \* as ExpoCrypto from ['"]expo-crypto['"]/);
  assert.match(polyfill, /typeof cryptoObject\.getRandomValues !== 'function'/);
  assert.match(polyfill, /value: ExpoCrypto\.getRandomValues/);
  assert.match(polyfill, /typeof runtime\.crypto\?\.getRandomValues !== 'function'/);
  assert.doesNotMatch(polyfill, /Math\.random|Date\.now/);
  assert.equal(packageJson.dependencies['expo-crypto'], '~15.0.9');
});

test('the entry point does not install a second competing random-values polyfill', () => {
  assert.doesNotMatch(entry, /react-native-get-random-values/);
});
