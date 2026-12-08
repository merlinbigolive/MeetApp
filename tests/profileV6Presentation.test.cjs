const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const screen = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'screens', 'MEEiCreatorProfileV6.tsx'), 'utf8');

test('the v6 presentation owns the Profile stats and Posts/Videos section', () => {
  for (const prop of [
    'statsFollowing?: number;',
    'statsFans?: number;',
    'postsCount?: number;',
    'videosCount?: number;',
    "selectedTab?: 'posts' | 'videos';",
    'postsContent?: React.ReactNode;',
    'videosContent?: React.ReactNode;',
  ]) assert.ok(screen.includes(prop), prop);
  assert.ok(screen.includes('Fans'));
  assert.ok(screen.includes('Following'));
  assert.ok(screen.includes('POSTS ({postsCount})'));
  assert.ok(screen.includes('VIDEOS ({videosCount})'));
  assert.ok(screen.includes('EspressoGoldTheme.colors.goldLight'));
  assert.ok(screen.includes('EspressoGoldTheme.colors.goldMid'));
});

test('App passes live owner and visitor counts and content into the v6 presentation', () => {
  for (const prop of [
    'statsFollowing={statsFollowing}',
    'statsFans={statsFans}',
    'postsCount={postsCount}',
    'videosCount={videosCount}',
    'selectedTab={selectedTab}',
    'postsContent={postsContent}',
    'videosContent={videosContent}',
    'showPosts={showPosts}',
  ]) assert.ok(app.includes(prop), prop);
  assert.ok(!app.includes('const SharedProfileStats ='));
  assert.ok(!app.includes('const SharedProfilePosts ='));
});
