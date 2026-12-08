const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const screen = readFileSync(join(__dirname, '..', 'src', 'profile-live-preview', 'MEEiCreatorProfileLivePreview.tsx'), 'utf8');

test('the active native Profile screen uses the PROFILE live-preview implementation', () => {
  assert.ok(app.includes("import { MEEiCreatorProfileLivePreview } from './src/profile-live-preview/MEEiCreatorProfileLivePreview';"));
  assert.ok(app.includes('<MEEiCreatorProfileLivePreview'));
  assert.ok(app.includes('</MEEiCreatorProfileLivePreview>'));
});

test('live-preview profile keeps the source hero, avatar, identity, social row and Latest Posts composition', () => {
  for (const marker of [
    'height: 252',
    'styles.coverGradient',
    'styles.avatarOuter',
    'styles.name',
    'styles.tagline',
    'styles.bio',
    'styles.socialRow',
    'Latest Posts',
    'View All',
    'styles.postsGrid',
    'Privacy  |  Terms',
  ]) assert.ok(screen.includes(marker), marker);
});

test('MEEi profile uses real profile data, caps cover media at three and keeps all supported social icons visible', () => {
  assert.ok(screen.includes('media.filter(Boolean).slice(0, 3)'));
  for (const platform of ['facebook', 'instagram', 'snapchat', 'youtube', 'tiktok', 'x', 'twitch', 'website']) {
    assert.ok(screen.includes(`id: '${platform}'`), platform);
  }
  assert.ok(screen.includes('socialLinks.map(item'));
  assert.ok(screen.includes('disabled={!item.enabled}'));
  assert.ok(screen.includes('latestPosts.slice(0, 4).map(post'));
  assert.ok(screen.includes('post.media.uri'));
});

test('storefront and shopping features are excluded from the MEEi Profile screen', () => {
  for (const forbidden of ['Shop My Favorites', 'View Shop', 'shopping bag', 'onAddToCart', 'checkout', 'products.map']) {
    assert.ok(!screen.toLowerCase().includes(forbidden.toLowerCase()), forbidden);
  }
});

test('profile actions remain delegated to the existing authenticated MEEi handlers', () => {
  for (const marker of [
    'onEdit={isOwner ? () => setEditing(true) : undefined}',
    'onSocialPress={onSocialPress}',
    'onViewAllPosts={() => setProfileContentTab(\'posts\')}',
    'onFooterLegalPress={() => setLegalVisible(true)}',
  ]) assert.ok(app.includes(marker), marker);
});
