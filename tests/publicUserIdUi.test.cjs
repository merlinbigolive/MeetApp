const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');

test('owner and visitor profile layouts render the numeric Public User ID separately from username', () => {
  assert.match(app, /publicUserId:\s*profilePublicUserId/);
  assert.match(app, /ID : \{profilePublicUserId\}/);
  assert.match(app, /publicUserId=\{publicUserId\}/);
  assert.match(app, /publicUserId=\{otherPublicUserId \|\| selectedProfile\.public_user_id\}/);
  assert.match(app, /profileUsername\.replace\(\/[\^\/@#]\/g, ''\)/);
  assert.doesNotMatch(app, /ID : \{profileUsername/);
});

test('the signed-in profile fetches public_user_id from the dedicated database column', () => {
  assert.match(app, /select\('username, display_name, public_user_id,/);
  assert.match(app, /setPublicUserId\(profileForm\.publicUserId \|\| null\)/);
});
