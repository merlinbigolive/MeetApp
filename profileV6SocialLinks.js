const PROFILE_V6_SOCIAL_PLATFORMS = [
  { id: 'facebook', label: 'Facebook', field: 'facebook', iconName: 'logo-facebook' },
  { id: 'instagram', label: 'Instagram', field: 'instagram', iconName: 'logo-instagram' },
  { id: 'snapchat', label: 'Snapchat', field: 'snapchat', iconName: 'logo-snapchat' },
  { id: 'youtube', label: 'YouTube', field: 'youtube', iconName: 'logo-youtube' },
  { id: 'tiktok', label: 'TikTok', field: 'tiktok', iconName: 'logo-tiktok' },
  { id: 'x', label: 'X', field: 'x', iconName: 'logo-twitter' },
  { id: 'twitch', label: 'Twitch', field: 'twitch', iconName: 'logo-twitch' },
  { id: 'website', label: 'Website', field: 'website', iconName: 'globe-outline' },
];

function normalizeProfileV6Url(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
}

/**
 * Build the v6 kit's circular social-link items from the authenticated MEEi
 * profile model. All eight icons remain visible; missing URLs are disabled.
 * The caller must apply profile privacy gating before passing a non-owner profile here.
 */
function buildProfileV6SocialLinks(profile) {
  if (!profile || typeof profile !== 'object') return [];
  return PROFILE_V6_SOCIAL_PLATFORMS
    .map(platform => {
      const url = normalizeProfileV6Url(profile[platform.field]);
      return {
        id: platform.id,
        label: platform.label,
        handle: '',
        url,
        iconName: platform.iconName,
        enabled: !!url,
      };
    });
}

function buildProfileV6Website(profile) {
  return normalizeProfileV6Url(profile && profile.website);
}

module.exports = {
  PROFILE_V6_SOCIAL_PLATFORMS,
  normalizeProfileV6Url,
  buildProfileV6SocialLinks,
  buildProfileV6Website,
};
