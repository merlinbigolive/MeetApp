const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildProfileBootstrapPayloads,
  ensureProfileExists,
} = require('../profileBootstrap');

const user = {
  id: '12345678-90ab-cdef-1234-567890abcdef',
  email: '  Creator.Name+test@example.com',
  user_metadata: { display_name: '  Creator Name  ' },
};

test('creates an internal non-email username while keeping public name and username blank', () => {
  const payloads = buildProfileBootstrapPayloads(user);
  for (const payload of [payloads.primary, payloads.fallback]) {
    assert.equal(payload.username, payload === payloads.primary ? 'user_1234567890abcdef' : 'member_1234567890abcdef');
    assert.equal(payload.display_name, '');
    assert.equal(payload.id, user.id);
  }
});

test('does not read Google email or profile metadata when creating a profile', () => {
  const noProviderDetails = { id: user.id };
  const payload = buildProfileBootstrapPayloads(noProviderDetails).primary;
  assert.equal(payload.username, 'user_1234567890abcdef');
  assert.equal(payload.display_name, '');
});

test('reserves official handles even when numeric suffixes are added', () => {
  const { isReservedUsername } = require('../profileValidation');
  for (const username of ['meei123', 'meeiofficial123', 'meeimoderationteam7', 'moderationteam42']) {
    assert.equal(isReservedUsername(username), true);
  }
  assert.equal(isReservedUsername('creator_123'), false);
});

test('keeps display name blank when provider metadata is absent or blank', () => {
  const payloads = buildProfileBootstrapPayloads({
    id: user.id, email: '  New.User@example.com', user_metadata: { display_name: '  ' },
  });
  assert.equal(payloads.primary.display_name, '');
});

test('generates an internal username independently of any email address', () => {
  for (const email of ['meei@example.com', 'meeiofficial@example.com', 'meei2026@example.com', 'moderationteam@example.com']) {
    const payloads = buildProfileBootstrapPayloads({ id: user.id, email });
    assert.equal(payloads.primary.username, 'user_1234567890abcdef');
    assert.match(payloads.primary.username, /^[a-z0-9_]{3,25}$/);
  }
});

test('rejects a missing signed-in user ID', () => {
  assert.throws(() => buildProfileBootstrapPayloads({ email: 'a@example.com' }), /user ID is required/);
});

test('does not insert when the profile already exists', async () => {
  let inserts = 0;
  const result = await ensureProfileExists({
    user,
    findProfile: async () => true,
    insertProfile: async () => { inserts += 1; },
  });
  assert.deepEqual(result, { created: false, username: null });
  assert.equal(inserts, 0);
});

test('creates the primary profile when the first insert succeeds', async () => {
  const inserted = [];
  const result = await ensureProfileExists({
    user,
    findProfile: async () => false,
    insertProfile: async payload => { inserted.push(payload); },
  });
  assert.deepEqual(result, { created: true, username: 'user_1234567890abcdef' });
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].id, user.id);
  assert.equal(inserted[0].display_name, '');
});

test('accepts a profile created by a concurrent bootstrap after primary insert fails', async () => {
  let lookups = 0;
  let inserts = 0;
  const result = await ensureProfileExists({
    user,
    findProfile: async () => ++lookups > 1,
    insertProfile: async () => { inserts += 1; throw Object.assign(new Error('duplicate key'), { code: '23505' }); },
  });
  assert.deepEqual(result, { created: false, username: null });
  assert.equal(inserts, 1);
});

test('retries with the deterministic fallback username after primary insert failure', async () => {
  const inserted = [];
  const result = await ensureProfileExists({
    user,
    findProfile: async () => false,
    insertProfile: async payload => {
      inserted.push(payload);
      if (inserted.length === 1) throw Object.assign(new Error('username already taken'), { code: '23505' });
    },
  });
  assert.deepEqual(result, { created: true, username: 'member_1234567890abcdef' });
  assert.equal(inserted.length, 2);
  assert.equal(inserted[1].username, 'member_1234567890abcdef');
});

test('reports the fallback insert error when both username attempts fail', async () => {
  await assert.rejects(
    ensureProfileExists({
      user,
      findProfile: async () => false,
      insertProfile: async payload => {
        throw Object.assign(
          new Error(payload.username.startsWith('member_') ? 'fallback rejected' : 'primary rejected'),
          { code: '23505' },
        );
      },
    }),
    /Could not create your profile: fallback rejected/,
  );
});

test('does not hide lookup errors during profile bootstrap', async () => {
  await assert.rejects(
    ensureProfileExists({
      user,
      findProfile: async () => { throw new Error('permission denied'); },
      insertProfile: async () => {},
    }),
    /permission denied/,
  );
});

test('does not retry a non-unique database failure with a fallback username', async () => {
  let inserts = 0;
  await assert.rejects(
    ensureProfileExists({
      user,
      findProfile: async () => false,
      insertProfile: async () => {
        inserts += 1;
        throw Object.assign(new Error('permission denied'), { code: '42501' });
      },
    }),
    /permission denied/,
  );
  assert.equal(inserts, 1);
});
