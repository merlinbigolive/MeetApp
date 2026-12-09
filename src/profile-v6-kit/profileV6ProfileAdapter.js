const { buildProfileV6SocialLinks, buildProfileV6Website } = require('../../profileV6SocialLinks');

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function asCount(value) {
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

function availableMediaUri(media) {
  if (!media || typeof media !== 'object' || media.unavailable) return null;
  return typeof media.uri === 'string' && media.uri.trim() ? media.uri.trim() : null;
}

/**
 * Maps authenticated MEEi profile data into a v6 presentation model.
 * This adapter intentionally has no demo-data fallback. Social links fail
 * closed unless the caller has already established profile access.
 */
function buildProfileV6ViewModel(input = {}) {
  const profile = input.profile && typeof input.profile === 'object' ? input.profile : {};
  const media = input.media && typeof input.media === 'object' ? input.media : {};
  const stats = input.stats && typeof input.stats === 'object' ? input.stats : {};
  const content = input.content && typeof input.content === 'object' ? input.content : {};
  const access = input.access && typeof input.access === 'object' ? input.access : {};

  const socialProfile = {
    facebook: profile.facebook,
    instagram: profile.instagram,
    snapchat: profile.snapchat,
    youtube: profile.youtube,
    tiktok: profile.tiktok,
    x: profile.x,
    twitch: profile.twitch,
    website: profile.website,
  };

  return {
    id: asText(profile.id),
    publicUserId: asText(profile.publicUserId),
    displayName: asText(profile.displayName),
    username: asText(profile.username),
    bio: asText(profile.bio),
    website: buildProfileV6Website({ website: profile.website }),
    avatarUri: availableMediaUri(media.avatar),
    coverMedia: Array.isArray(media.covers)
      ? media.covers.filter(item => availableMediaUri(item)).slice(0, 3)
      : [],
    socialLinks: access.canViewSocialLinks === true
      ? buildProfileV6SocialLinks(socialProfile)
      : [],
    stats: {
      fans: asCount(stats.fans),
      following: asCount(stats.following),
      posts: asCount(stats.posts),
      videos: asCount(stats.videos),
    },
    posts: Array.isArray(content.posts) ? content.posts.filter(Boolean) : [],
    videos: Array.isArray(content.videos) ? content.videos.filter(Boolean) : [],
    // No verification or paid tier is inferred from profile text or client state.
    verified: input.entitlements?.verificationStatus === 'approved',
    subscriptionTier: input.entitlements?.subscriptionStatus === 'active'
      && ['VIP', 'SVIP'].includes(input.entitlements?.subscriptionTier)
      ? input.entitlements.subscriptionTier
      : null,
    // These v6 sections have no connected MEEi source yet; never inject kit samples.
    highlights: [],
    featuredVideo: null,
    latestPosts: [],
    favoriteItems: [],
  };
}

module.exports = { buildProfileV6ViewModel, availableMediaUri };
