const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = join(__dirname, '..');
const entry = readFileSync(join(root, 'index.js'), 'utf8');
const polyfill = readFileSync(join(root, 'cryptoPolyfill.ts'), 'utf8');
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const compiledPolyfill = ts.transpileModule(polyfill, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function runPolyfill(existingCrypto) {
  const calls = [];
  const expoCrypto = {
    getRandomValues(array) {
      calls.push(array);
      for (let index = 0; index < array.length; index += 1) array[index] = index + 1;
      return array;
    },
  };
  const sandbox = {
    Uint32Array,
    exports: {},
    require(specifier) {
      assert.equal(specifier, 'expo-crypto');
      return expoCrypto;
    },
  };
  if (existingCrypto !== undefined) sandbox.crypto = existingCrypto;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(compiledPolyfill, sandbox, { filename: 'cryptoPolyfill.js' });
  return { runtime: sandbox, calls, expoCrypto };
}

test('secure Expo crypto polyfill is initialized before the app and Supabase modules', () => {
  assert.match(entry, /^import ['"]\.\/cryptoPolyfill['"];?/);
  assert.ok(entry.indexOf("import './cryptoPolyfill'") < entry.indexOf("from 'expo'"));
  assert.ok(entry.indexOf("import './cryptoPolyfill'") < entry.indexOf("from './App'"));
});

test('installs Expo secure random generation when the Android runtime has no crypto object', () => {
  const { runtime, calls } = runPolyfill();
  assert.equal(typeof runtime.crypto.getRandomValues, 'function');
  const values = new Uint32Array(4);
  const returned = runtime.crypto.getRandomValues(values);
  assert.equal(returned, values);
  assert.deepEqual(Array.from(values), [1, 2, 3, 4]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0], values);
});

test('repairs a partial crypto object without replacing its other properties', () => {
  const existingCrypto = { subtle: { preserved: true }, getRandomValues: undefined };
  const { runtime, calls } = runPolyfill(existingCrypto);
  assert.equal(runtime.crypto, existingCrypto);
  assert.equal(runtime.crypto.subtle, existingCrypto.subtle);
  assert.equal(typeof runtime.crypto.getRandomValues, 'function');
  runtime.crypto.getRandomValues(new Uint8Array(2));
  assert.equal(calls.length, 1);
});

test('keeps an already working crypto.getRandomValues implementation unchanged', () => {
  const original = () => 'existing-implementation';
  const existingCrypto = { getRandomValues: original };
  const { runtime, calls } = runPolyfill(existingCrypto);
  assert.equal(runtime.crypto, existingCrypto);
  assert.equal(runtime.crypto.getRandomValues, original);
  assert.equal(runtime.crypto.getRandomValues(), 'existing-implementation');
  assert.equal(calls.length, 0);
});

test('fails closed if Expo Crypto does not provide getRandomValues', () => {
  const sandbox = {
    Uint32Array,
    exports: {},
    require: () => ({}),
  };
  sandbox.globalThis = sandbox;
  assert.throws(
    () => vm.runInNewContext(compiledPolyfill, sandbox, { filename: 'cryptoPolyfill.js' }),
    /MEEi secure random generator is unavailable/,
  );
});

test('uses Expo Crypto and never falls back to predictable pseudo-random values', () => {
  assert.match(polyfill, /import \* as ExpoCrypto from ['"]expo-crypto['"]/);
  assert.match(polyfill, /value: ExpoCrypto\.getRandomValues/);
  assert.doesNotMatch(polyfill, /Math\.random|Date\.now/);
  assert.equal(packageJson.dependencies['expo-crypto'], '~15.0.9');
});

test('the entry point does not install a second competing random-values polyfill', () => {
  assert.doesNotMatch(entry, /react-native-get-random-values/);
});
