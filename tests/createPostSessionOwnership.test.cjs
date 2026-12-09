const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Create Post rechecks the active account after upload and before inserting post metadata', () => {
  const source = fs.readFileSync(require.resolve('../App.tsx'), 'utf8');
  const start = source.indexOf('  const publishPost = async () => {');
  const end = source.indexOf('\n  const toggleVideoLike = async', start);
  assert.notEqual(start, -1, 'publishPost handler must exist');
  assert.notEqual(end, -1, 'publishPost handler boundary must exist');

  const handler = source.slice(start, end);
  const upload = handler.indexOf('await uploadMediaObject(');
  const sessionRead = handler.indexOf('await client.auth.getSession()', upload);
  const ownerCheck = handler.indexOf('postUploadAuth.session?.user.id !== userId || currentUserId !== userId', sessionRead);
  const insert = handler.indexOf("client.from('posts').insert(", ownerCheck);

  assert.ok(upload >= 0, 'post media upload must exist');
  assert.ok(sessionRead > upload, 'active auth session must be re-read after upload');
  assert.ok(ownerCheck > sessionRead, 'account ownership must be checked after session read');
  assert.ok(insert > ownerCheck, 'post metadata must not be inserted before ownership check');
  assert.match(handler.slice(ownerCheck, insert), /throw new Error\(/, 'account mismatch must fail closed');
});
