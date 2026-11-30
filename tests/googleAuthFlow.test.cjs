const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = readFileSync(join(__dirname, '..', 'googleAuth.ts'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function loadGoogleAuth({ startResult, browserResult, exchangeError = null, client = true }) {
  const calls = [];
  const supabase = client ? {
    auth: {
      async signInWithOAuth(options) {
        calls.push(['signInWithOAuth', options]);
        return startResult ?? {
          data: { url: 'https://project.supabase.co/auth/v1/authorize?provider=google', flowId: 'flow-123' },
          error: null,
        };
      },
      async exchangeCodeForSession(...args) {
        calls.push(['exchangeCodeForSession', ...args]);
        return { error: exchangeError };
      },
    },
  } : null;
  const webBrowser = {
    maybeCompleteAuthSession() { calls.push(['maybeCompleteAuthSession']); },
    async openAuthSessionAsync(...args) {
      calls.push(['openAuthSessionAsync', ...args]);
      return browserResult ?? {
        type: 'success',
        url: 'meetapp://auth/callback?code=one-time-code',
      };
    },
  };
  const sandbox = {
    URL,
    require(specifier) {
      if (specifier === 'expo-web-browser') return webBrowser;
      if (specifier === './supabase') return { supabase };
      throw new Error('Unexpected module: ' + specifier);
    },
    module: { exports: {} },
  };
  sandbox.exports = sandbox.module.exports;
  vm.runInNewContext(compiled, sandbox, { filename: 'googleAuth.js' });
  return { startGoogleOAuthSignIn: sandbox.module.exports.startGoogleOAuthSignIn, calls };
}

test('starts Google OAuth, receives the app callback, and exchanges its code with the matching PKCE flow', async () => {
  const { startGoogleOAuthSignIn, calls } = loadGoogleAuth({});
  assert.equal(await startGoogleOAuthSignIn(), null);
  const start = calls.find(([name]) => name === 'signInWithOAuth');
  assert.equal(start[1].provider, 'google');
  assert.equal(start[1].options.redirectTo, 'meetapp://auth/callback');
  assert.equal(start[1].options.skipBrowserRedirect, true);
  const browser = calls.find(([name]) => name === 'openAuthSessionAsync');
  assert.equal(browser[1], 'https://project.supabase.co/auth/v1/authorize?provider=google');
  assert.equal(browser[2], 'meetapp://auth/callback');
  const exchange = calls.find(([name]) => name === 'exchangeCodeForSession');
  assert.equal(exchange[1], 'one-time-code');
  assert.deepEqual(Array.from(exchange[2] ? Object.entries(exchange[2]) : []), [['flowId', 'flow-123']]);
});

test('does not exchange a code when the user cancels Google sign-in', async () => {
  const { startGoogleOAuthSignIn, calls } = loadGoogleAuth({
    browserResult: { type: 'cancel' },
  });
  assert.equal(await startGoogleOAuthSignIn(), 'Google sign-in was cancelled.');
  assert.equal(calls.some(([name]) => name === 'exchangeCodeForSession'), false);
});

test('surfaces provider callback errors without attempting a code exchange', async () => {
  const { startGoogleOAuthSignIn, calls } = loadGoogleAuth({
    browserResult: {
      type: 'success',
      url: 'meetapp://auth/callback?error=access_denied&error_description=User%20cancelled',
    },
  });
  const result = await startGoogleOAuthSignIn();
  assert.match(result, /User cancelled/);
  assert.equal(calls.some(([name]) => name === 'exchangeCodeForSession'), false);
});

test('reports missing authorization code instead of exchanging an empty value', async () => {
  const { startGoogleOAuthSignIn, calls } = loadGoogleAuth({
    browserResult: { type: 'success', url: 'meetapp://auth/callback' },
  });
  assert.match(await startGoogleOAuthSignIn(), /valid sign-in code/);
  assert.equal(calls.some(([name]) => name === 'exchangeCodeForSession'), false);
});

test('reports a Supabase code-exchange failure', async () => {
  const { startGoogleOAuthSignIn } = loadGoogleAuth({
    exchangeError: { message: 'PKCE verifier not found' },
  });
  assert.match(await startGoogleOAuthSignIn(), /PKCE verifier not found/);
});

test('returns a clear setup message when Supabase is not configured', async () => {
  const { startGoogleOAuthSignIn, calls } = loadGoogleAuth({ client: false });
  assert.equal(await startGoogleOAuthSignIn(), 'MEEi login is not configured yet. Please try again later.');
  assert.equal(calls.some(([name]) => ['signInWithOAuth', 'openAuthSessionAsync', 'exchangeCodeForSession'].includes(name)), false);
  assert.equal(calls.filter(([name]) => name === 'maybeCompleteAuthSession').length, 1);
});
