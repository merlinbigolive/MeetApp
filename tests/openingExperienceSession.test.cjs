const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = join(__dirname, '..');
const helperSource = readFileSync(join(root, 'openingExperience.ts'), 'utf8');
const entrySource = readFileSync(join(root, 'index.js'), 'utf8');
const compiled = ts.transpileModule(helperSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const sandbox = { exports: {}, module: { exports: {} } };
sandbox.exports = sandbox.module.exports;
vm.runInNewContext(compiled, sandbox);
const { shouldShowOpeningExperience } = sandbox.module.exports;

test('does not cover the app while the saved auth session is still being restored', () => {
  assert.equal(shouldShowOpeningExperience(false, false), false);
});

test('shows the welcome experience after session restoration when no session exists', () => {
  assert.equal(shouldShowOpeningExperience(true, false), true);
});

test('skips the welcome experience when a saved session is restored', () => {
  assert.equal(shouldShowOpeningExperience(true, true), false);
});

test('the app entry point checks Supabase session before rendering the welcome overlay', () => {
  assert.match(entrySource, /supabase\.auth\.getSession\(\)/);
  assert.match(entrySource, /shouldShowOpeningExperience\(authChecked, hasSession\)/);
  assert.match(entrySource, /onComplete=\{\(\) => setHasSession\(true\)\}/);
});
