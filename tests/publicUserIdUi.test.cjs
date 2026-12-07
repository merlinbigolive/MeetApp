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
  assert.ok(app.includes("if (!/^[0-9]{6}$/.test(nextId))"));
  assert.ok(app.includes("value.replace(/[^0-9]/g, '').slice(0, 6)"));
  assert.doesNotMatch(app, /publicUserId=\{otherPublicUserId \|\| selectedProfile\.public_user_id\}\s+onChangePublicUserId=/);
});

test('free Public User ID changes accept only six numeric digits', () => {
  const validFreeChangeId = /^[0-9]{6}$/;
  for (const value of ['100000', '654321', '999999']) {
    assert.equal(validFreeChangeId.test(value), true, value);
  }
  for (const value of ['1234', '12345', 'abcd', 'abcde', 'abcdef', 'ab12', 'a1b2c3', '123', '1234567', '']) {
    assert.equal(validFreeChangeId.test(value), false, value);
  }
  assert.ok(sql.includes('p_new_id := lower(btrim(p_new_id))'));
  assert.ok(sql.includes("p_new_id !~ '^[0-9]{6}
  assert.ok(sql.includes('Premium custom IDs require an active server-verified annual entitlement'));
  assert.ok(app.includes('Premium custom IDs (4–6 letters or numbers) remain unavailable until an active annual entitlement is verified.'));
});
"));
  assert.ok(sql.includes('Premium custom IDs require an active server-verified annual entitlement'));
  assert.ok(app.includes('Premium custom IDs (4–6 letters or numbers) remain unavailable until an active annual entitlement is verified.'));
});
