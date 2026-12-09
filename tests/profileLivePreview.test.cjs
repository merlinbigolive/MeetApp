const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const screen = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'screens', 'MEEiCreatorProfileV6.tsx'), 'utf8');
const socialRow = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'components', 'SocialLinksRow.tsx'), 'utf8');

test('the authenticated app renders the approved Profile v6 kit component', () => {
  assert.ok(app.includes("import { MEEiCreatorProfileV6 } from './src/profile-v6-kit/screens/MEEiCreatorProfileV6';"));
  assert.ok(app.includes('<MEEiCreatorProfileV6'));
  assert.ok(app.includes('</MEEiCreatorProfileV6>'));
});

test('Profile v6 uses live MEEi media, caps cover media at three and keeps all supported social icons', () => {
  assert.ok(screen.includes('media.filter(Boolean).slice(0, 3)'));
  for (const platform of ['facebook', 'instagram', 'snapchat', 'youtube', 'tiktok', 'x', 'twitch', 'website']) {
    assert.ok(screen.includes("id: '" + platform + "'"), platform);
  }
  assert.ok(screen.includes('<SocialLinksRow') && screen.includes('links={links}'));
  assert.ok(socialRow.includes('disabled={!item.enabled || !item.url}'));
  assert.ok(screen.includes('latestPosts.slice(0, 4).map(post'));
  assert.ok(screen.includes('post.media.uri'));
});

test('Profile v6 retains original empty section positions without inventing demo records', () => {
  for (const marker of ['No highlights yet', 'No featured video yet', 'No favorites yet', 'Latest Posts', 'View All']) {
    assert.ok(screen.includes(marker), marker);
  }
  for (const forbidden of ['INITIAL_CREATOR_PROFILE', 'INITIAL_ADMIN_SUBSCRIPTION_STATE', 'favoriteItems.map', 'featuredVideo.videoUrl', 'profile.highlights.map']) {
    assert.ok(!screen.includes(forbidden), forbidden);
  }
});

test('profile actions remain delegated to authenticated MEEi handlers', () => {
  for (const marker of [
    'onEdit={isOwner ? () => setEditing(true) : undefined}',
    'onSocialPress={onSocialPress}',
    "onViewAllPosts={() => setProfileContentTab('posts')}",
    'onFooterLegalPress={() => setLegalVisible(true)}',
  ]) assert.ok(app.includes(marker), marker);
});

test('the owner Profile exposes the authenticated Creator Center entry point', () => {
  assert.ok(app.includes('accessibilityLabel="Open Creator Center"'));
  assert.ok(app.includes('onPress={() => setCreatorCenterVisible(true)}'));
  assert.ok(app.includes('<CreatorCenterNavigator authenticatedCreatorId={currentUserId}'));
});
