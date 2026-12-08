const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const profileV6 = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'screens', 'MEEiCreatorProfileV6.tsx'), 'utf8');
const sql = readFileSync(join(__dirname, '..', 'supabase_meei_public_user_id_setup.sql'), 'utf8');

test('owner and visitor profile layouts render the Public User ID separately from username', () => {
  assert.ok(app.includes('publicUserId: profilePublicUserId'));
  assert.ok(profileV6.includes('ID : {publicUserId}'));
  assert.ok(app.includes('publicUserId={publicUserId}'));
  assert.ok(app.includes('publicUserId={otherProfileReady ? (otherPublicUserId || selectedProfile.public_user_id) : selectedProfile.public_user_id}'));
  assert.ok(profileV6.includes("username.replace(/^@+/, '')"));
  assert.ok(!profileV6.includes('ID : {username'));
});

test('the signed-in profile fetches public_user_id from the dedicated database column', () => {
  assert.ok(app.includes("select('username, display_name, public_user_id,"));
  assert.ok(app.includes('setPublicUserId(profileForm.publicUserId || null)'));
});

test('Change ID is available only on the signed-in owner profile, beside the ID', () => {
  assert.ok(app.includes('onChangePublicUserId={openPublicUserIdChange}'));
  assert.ok(profileV6.includes('isOwner && onChangePublicUserId && ('));
  assert.ok(profileV6.includes('<Pressable onPress={onChangePublicUserId} style={styles.changeIdPill}>'));
  assert.match(app, /publicUserId=\\{otherProfileReady \\? \\(otherPublicUserId \\|\\| selectedProfile\\.public_user_id\\) : selectedProfile\\.public_user_id\\}\\s+tagline=/);
  assert.ok(app.includes("supabase.rpc('change_public_user_id', { p_new_id: nextId })"));
  assert.ok(app.includes("if (!/^[0-9]{6}$/.test(nextId))"));
  assert.ok(app.includes("value.replace(/[^0-9]/g, '').slice(0, 6)"));
  assert.ok(!app.includes('publicUserId={otherPublicUserId || selectedProfile.public_user_id}\n        onChangePublicUserId='));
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
  assert.ok(sql.includes(["p_new_id !~ '", "^[0-9]{6}", "$'"].join("")));
  assert.ok(sql.includes('Premium custom IDs require an active server-verified annual entitlement'));
  assert.ok(app.includes('Premium custom IDs (4–6 letters or numbers) remain unavailable until an active annual entitlement is verified.'));
});
