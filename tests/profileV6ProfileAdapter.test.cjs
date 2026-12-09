const test = require('node:test');
const assert = require('node:assert/strict');
const { buildProfileV6ViewModel } = require('../src/profile-v6-kit/profileV6ProfileAdapter');

test('maps only supplied MEEi profile data and keeps v6 demo sections empty', () => {
  const view = buildProfileV6ViewModel({
    profile: {
      id: 'user-1',
      publicUserId: '586956',
      displayName: 'Sonia',
      username: 'sonia',
      bio: 'Hello',
      instagram: 'instagram.com/sonia',
      website: 'sonia.example',
    },
    media: {
      avatar: { uri: 'https://cdn.example/avatar.jpg' },
      covers: [{ uri: 'https://cdn.example/cover.jpg' }],
    },
    stats: { fans: 12, following: 8, posts: 3, videos: 2 },
    content: { posts: [{ id: 'p1' }], videos: [{ id: 'v1' }] },
    access: { canViewSocialLinks: true },
  });

  assert.equal(view.displayName, 'Sonia');
  assert.equal(view.publicUserId, '586956');
  assert.equal(view.avatarUri, 'https://cdn.example/avatar.jpg');
  assert.equal(view.website, 'https://sonia.example');
  assert.deepEqual(view.socialLinks.map(link => link.id), [
    'facebook', 'instagram', 'snapchat', 'youtube', 'tiktok', 'x', 'twitch', 'website',
  ]);
  assert.equal(view.socialLinks.find(link => link.id === 'instagram').enabled, true);
  assert.equal(view.socialLinks.find(link => link.id === 'facebook').enabled, false);
  assert.equal(view.socialLinks.find(link => link.id === 'website').enabled, true);
  assert.deepEqual(view.stats, { fans: 12, following: 8, posts: 3, videos: 2 });
  assert.deepEqual(view.posts, [{ id: 'p1' }]);
  assert.deepEqual(view.videos, [{ id: 'v1' }]);
  assert.deepEqual(view.highlights, []);
  assert.equal(view.featuredVideo, null);
  assert.deepEqual(view.latestPosts, []);
  assert.deepEqual(view.favoriteItems, []);
});

test('hides social links by default and when private-profile access is not granted', () => {
  const input = { profile: { instagram: 'instagram.com/creator' } };
  assert.deepEqual(buildProfileV6ViewModel(input).socialLinks, []);
  assert.deepEqual(
    buildProfileV6ViewModel({ ...input, access: { canViewSocialLinks: false } }).socialLinks,
    [],
  );
});

test('never trusts client profile fields for verification or paid membership', () => {
  const view = buildProfileV6ViewModel({
    profile: { verified: true, subscriptionTier: 'SVIP' },
  });
  assert.equal(view.verified, false);
  assert.equal(view.subscriptionTier, null);
});

test('only accepts explicit server-authoritative approved verification and active VIP tier', () => {
  const view = buildProfileV6ViewModel({
    entitlements: {
      verificationStatus: 'approved',
      subscriptionStatus: 'active',
      subscriptionTier: 'VIP',
    },
  });
  assert.equal(view.verified, true);
  assert.equal(view.subscriptionTier, 'VIP');
});

test('drops unavailable media and clamps gallery to three real cover items', () => {
  const view = buildProfileV6ViewModel({
    media: {
      avatar: { uri: 'https://cdn.example/avatar.jpg', unavailable: true },
      covers: [
        { uri: 'https://cdn.example/1.jpg' },
        { uri: 'https://cdn.example/2.jpg' },
        { uri: 'https://cdn.example/3.jpg' },
        { uri: 'https://cdn.example/4.jpg' },
        { uri: 'https://cdn.example/5.jpg' },
        { uri: 'https://cdn.example/broken.jpg', unavailable: true },
      ],
    },
  });
  assert.equal(view.avatarUri, null);
  assert.equal(view.coverMedia.length, 3);
});
