const RESERVED_USERNAMES = new Set([
  'meei', 'meeiapp', 'meeiofficial', 'meeisvip', 'svipteam',
  'meeimoderation', 'meeimoderationteam', 'moderation', 'moderationteam', '123456',
]);

function isReservedUsername(username) {
  const normalized = String(username || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (/^meei[0-9]+$/.test(normalized)) return true;

  return [...RESERVED_USERNAMES].some(name => {
    if (normalized === name) return true;
    if (!normalized.startsWith(name)) return false;
    return /^[0-9]+$/.test(normalized.slice(name.length));
  });
}

/**
 * Validate the normalized profile values submitted by the profile editor.
 * Returns the same user-facing validation message used by the app, or null.
 */
function validateProfile(input) {
  if (!input.name || input.name.length > 40) {
    return { title: 'Check display name', message: 'Enter a display name between 1 and 40 characters.' };
  }
  if (!/^[a-z0-9]{4,6}$/.test(input.username)) {
    return { title: 'Check username', message: 'Username must be 4–6 characters and contain only letters or numbers. Spaces and symbols are not allowed.' };
  }
  if (isReservedUsername(input.username)) {
    return { title: 'Username reserved', message: 'This username is reserved for the official MEEi or Moderation Team account. Please choose another username.' };
  }
  if (input.bio.trim().length > 300) {
    return { title: 'Bio too long', message: 'Your bio can contain up to 300 characters.' };
  }
  if (input.accountType === 'business' && (!input.businessName || !input.businessCategory)) {
    return { title: 'Business details required', message: 'Enter your business name and category before switching to a professional business account.' };
  }
  if (input.businessName.length > 80 || input.businessCategory.length > 60 || input.businessDescription.trim().length > 500) {
    return { title: 'Business details too long', message: 'Business name: 80 characters, category: 60, description: 500.' };
  }
  if (input.website && !/^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/[^\s]*)?$/i.test(input.website)) {
    return { title: 'Check website', message: 'Enter a valid website address.' };
  }
  return null;
}

module.exports = { validateProfile, isReservedUsername };
