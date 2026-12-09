const PROFILE_ACTIVITY_STATUSES = new Set([
  'available', 'busy', 'work', 'drive', 'gym', 'school', 'college',
]);

function isProfileSessionOwner(sessionUserId, loadedProfileUserId) {
  return typeof sessionUserId === 'string' && sessionUserId.length > 0
    && typeof loadedProfileUserId === 'string' && loadedProfileUserId.length > 0
    && sessionUserId === loadedProfileUserId;
}

function mapProfileRecord(record) {
  const rawStatus = typeof record.activity_status === 'string' ? record.activity_status.toLowerCase() : '';
  const status = PROFILE_ACTIVITY_STATUSES.has(rawStatus) ? rawStatus : '';
  return {
    name: record.display_name || 'MEEi User',
    username: record.username || 'your_username',
    publicUserId: record.public_user_id || '',
    bio: record.bio || '',
    website: record.website_url || '',
    facebook: record.facebook_url || '',
    instagram: record.instagram_url || '',
    snapchat: record.snapchat_url || '',
    youtube: record.youtube_url || '',
    tiktok: record.tiktok_url || '',
    x: record.x_url || '',
    twitch: record.twitch_url || '',
    occupation: record.profession_category || '',
    accountType: record.account_type === 'business' ? 'business' : 'personal',
    businessName: record.business_name || '',
    businessCategory: record.business_category || '',
    businessDescription: record.business_description || '',
    isPrivateAccount: !!record.is_private,
    activity: status ? status.charAt(0).toUpperCase() + status.slice(1) : '',
    countryCode: String(record.country_code || '').toUpperCase(),
    countryName: String(record.country_name || ''),
  };
}

function buildProfileUpdate(profile, updatedAt) {
  const isBusiness = profile.accountType === 'business';
  const requestedActivity = typeof profile.activity === 'string' ? profile.activity.toLowerCase() : '';
  const activityStatus = PROFILE_ACTIVITY_STATUSES.has(requestedActivity) ? requestedActivity : 'available';
  return {
    display_name: profile.name.trim(),
    username: profile.username.trim().toLowerCase(),
    bio: profile.bio.trim(),
    website_url: profile.website.trim() || null,
    facebook_url: profile.facebook?.trim() || null,
    instagram_url: profile.instagram?.trim() || null,
    snapchat_url: profile.snapchat?.trim() || null,
    youtube_url: profile.youtube?.trim() || null,
    tiktok_url: profile.tiktok?.trim() || null,
    x_url: profile.x?.trim() || null,
    twitch_url: profile.twitch?.trim() || null,
    profession_category: profile.occupation.trim() || null,
    account_type: profile.accountType,
    business_name: isBusiness ? profile.businessName.trim() : null,
    business_category: isBusiness ? profile.businessCategory.trim() : null,
    business_description: isBusiness ? profile.businessDescription.trim() || null : null,
    is_private: !!profile.isPrivateAccount,
    country_code: profile.countryCode,
    country_name: profile.countryName,
    activity_status: activityStatus,
    updated_at: updatedAt,
  };
}


function resolveProfileCountry({ savedCountryCode, savedCountryName, deviceCountryCode, deviceCountryName, getDisplayName }) {
  const savedCode = String(savedCountryCode || '').toUpperCase();
  const savedName = String(savedCountryName || '');
  const deviceCode = String(deviceCountryCode || 'IN').toUpperCase();
  const deviceName = String(deviceCountryName || deviceCode);
  const countryCode = savedCode || deviceCode;
  const countryName = savedName || (savedCode ? getDisplayName(savedCode) : deviceName);
  const persistFields = {};

  if (!savedCode && !savedName) {
    persistFields.country_code = deviceCode;
    persistFields.country_name = deviceName;
  } else if (savedCode && !savedName) {
    persistFields.country_name = getDisplayName(savedCode);
  }

  return { countryCode, countryName, persistFields };
}

function mapProfileMediaRecord(record, signedUrl) {
  const uri = typeof signedUrl === 'string' && signedUrl.trim() ? signedUrl : '';
  return {
    uri,
    type: record.media_type,
    name: record.original_name || undefined,
    storagePath: record.storage_path,
    unavailable: !uri,
  };
}

function buildProfileMediaUpdate(record) {
  // These are the only fields an existing gallery row needs to change.
  // Keep ownership and media kind immutable during a replacement update.
  return {
    position: record.position,
    storage_path: record.storage_path,
    media_type: record.media_type,
    original_name: record.original_name ?? null,
    updated_at: record.updated_at,
  };
}

async function resolveProfileMediaPreview(record, createSignedUrl) {
  try {
    const { data, error } = await createSignedUrl(record.storage_path);
    return {
      media: mapProfileMediaRecord(record, error ? null : data?.signedUrl),
      errorMessage: error ? (typeof error.message === 'string' ? error.message : String(error)) : null,
    };
  } catch (error) {
    return {
      media: mapProfileMediaRecord(record, null),
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

function getAcceptedFollowedUserIds(rows) {
  if (!Array.isArray(rows)) return [];
  return [...new Set(rows
    .filter(row => row && row.status === 'accepted' && typeof row.followed_id === 'string' && row.followed_id.length > 0)
    .map(row => row.followed_id))];
}

function canViewProfileSocialLinks(isPrivateAccount, isFollowing) {
  return !isPrivateAccount || isFollowing;
}

module.exports = { getAcceptedFollowedUserIds, canViewProfileSocialLinks, isProfileSessionOwner, mapProfileRecord, buildProfileUpdate, buildProfileMediaUpdate, mapProfileMediaRecord, resolveProfileMediaPreview, resolveProfileCountry };
