const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const sql = readFileSync(join(__dirname, '..', 'supabase_meei_public_user_id_setup.sql'), 'utf8');

test('owner and visitor profile layouts render the Public User ID separately from username', () => {
  assert.match(app, /publicUserId:\s*profilePublicUserId/);
  assert.match(app, /ID : \{profilePublicUserId\}/);
  assert.match(app, /publicUserId=\{publicUserId\}/);
  assert.match(app, /publicUserId=\{otherPublicUserId \|\| selectedProfile\.public_user_id\}/);
  assert.ok(app.includes("profileUsername.replace(/[@#]/g, '')"));
  assert.doesNotMatch(app, /ID : \{profileUsername/);
});

test('the signed-in profile fetches public_user_id from the dedicated database column', () => {
  assert.match(app, /select\('username, display_name, public_user_id,/);
  assert.match(app, /setPublicUserId\(profileForm\.publicUserId \|\| null\)/);
});

test('Change ID is available only on the signed-in owner profile, beside the ID', () => {
  assert.ok(app.includes('onChangePublicUserId={openPublicUserIdChange}'));
  assert.ok(app.includes('!!onChangePublicUserId && <Pressable accessibilityRole="button" accessibilityLabel="Change ID" onPress={onChangePublicUserId}'));
  assert.ok(app.includes('publicUserId={otherPublicUserId || selectedProfile.public_user_id}\n        bio='));
  assert.ok(app.includes("supabase.rpc('change_public_user_id', { p_new_id: nextId })"));
  assert.ok(app.includes("if (!/^[a-z0-9]{4,6}$/.test(nextId))"));
  assert.ok(app.includes("value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toLowerCase()"));
  assert.doesNotMatch(app, /publicUserId=\{otherPublicUserId \|\| selectedProfile\.public_user_id\}\s+onChangePublicUserId=/);
});


test('custom Public User ID accepts 4-6 alphanumeric characters and rejects symbols', () => {
  const validId = /^[a-z0-9]{4,6}$/;
  for (const value of ['1234', '12345', '123456', 'abcd', 'abcde', 'abcdef', 'ab12', 'a1b2c3']) {
    assert.equal(validId.test(value), true, value);
  }
  for (const value of ['123', 'abcdefg', 'ab-cd', 'ab cd', 'ab_cd', '']) {
    assert.equal(validId.test(value), false, value);
  }
  assert.ok(sql.includes('p_new_id := lower(btrim(p_new_id))'));
  assert.ok(sql.includes("p_new_id !~ '^[a-z0-9]{4,6}
  assert.match(sql, /p_new_id !~ '\\^\\[a-z0-9\\]\\{4,6\\}\\\$'/);
  assert.match(sql, /p_new_id = '123456'/);
});
"));
  assert.match(sql, /p_new_id !~ '\\^\\[a-z0-9\\]\\{4,6\\}\\\$'/);
  assert.match(sql, /p_new_id = '123456'/);
});
