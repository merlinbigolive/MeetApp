const { isReservedUsername } = require('./profileValidation');

function buildProfileBootstrapPayloads(user) {
  // Google is used only as the authentication provider. Never copy email or
  // provider metadata into the public MEEi profile.
  const userId = String(user && user.id || '');
  if (!userId) throw new Error('A signed-in user ID is required to create a profile.');

  const stableId = userId.replace(/-/g, '').toLowerCase();
  const internalUsername = 'user_' + stableId.slice(0, 16);
  const payload = {
    id: userId,
    username: internalUsername,
    display_name: '',
  };

  return {
    primary: { ...payload },
    fallback: { ...payload },
  };
}

async function ensureProfileExists({ user, findProfile, insertProfile }) {
  if (typeof findProfile !== 'function' || typeof insertProfile !== 'function') {
    throw new Error('Profile bootstrap requires lookup and insert functions.');
  }

  const payloads = buildProfileBootstrapPayloads(user);
  if (await findProfile(payloads.primary.id)) {
    return { created: false, username: null };
  }

  try {
    await insertProfile(payloads.primary);
    return { created: true, username: payloads.primary.username };
  } catch (primaryError) {
    // Only a uniqueness collision is recoverable with another username.
    // Permission, connectivity, and schema errors must surface immediately.
    if (!primaryError || primaryError.code !== '23505') throw primaryError;
    // Another concurrent bootstrap may have created the profile while this
    // request was attempting its insert. Prefer that row over a second insert.
    if (await findProfile(payloads.primary.id)) {
      return { created: false, username: null };
    }

    try {
      await insertProfile(payloads.fallback);
      return { created: true, username: payloads.fallback.username };
    } catch (fallbackError) {
      if (await findProfile(payloads.primary.id)) {
        return { created: false, username: null };
      }
      const reason = fallbackError && fallbackError.message
        ? fallbackError.message
        : (primaryError && primaryError.message) || 'Unknown database error';
      throw new Error('Could not create your profile: ' + reason);
    }
  }
}

module.exports = { buildProfileBootstrapPayloads, ensureProfileExists };
