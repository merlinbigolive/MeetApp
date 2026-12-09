const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const screen = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'screens', 'MEEiCreatorProfileV6.tsx'), 'utf8');
const editModal = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'components', 'MEEiEditProfileModalV6.tsx'), 'utf8');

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


test('v6 Latest Posts cards use real MEEi post media and preserve the original four-column card layout', () => {
  assert.ok(screen.includes('latestPosts?: ProfileV6LatestPost[];'));
  assert.ok(screen.includes('latestPosts.slice(0, 4).map(post'));
  assert.ok(screen.includes('post.media.uri'));
  assert.ok(screen.includes('post.title?.trim()'));
  assert.ok(screen.includes('FOUR_COL_CARD_W'));
  assert.ok(screen.includes('Latest Posts'));
  assert.ok(app.includes('latestPosts={ownProfileContent.posts}'));
  assert.ok(app.includes('latestPosts={!otherProfileReady || loadingOtherProfile || (selectedProfile.is_private && !following) ? [] : otherProfileContent.posts}'));
  assert.ok(app.includes("onViewAllPosts={() => setProfileContentTab('posts')}"));
});


test('v6 hero script and footer treatments retain the full MEEi brand without demo copy', () => {
  assert.ok(screen.includes('<Text style={styles.scriptText}>MEEi</Text>'));
  assert.ok(screen.includes('<Text style={styles.footerBrandText}>MEEi</Text>'));
  assert.ok(screen.includes('Privacy   |   Terms'));
  assert.ok(screen.includes('styles.footerBlock'));
  assert.ok(screen.includes('onPress={onFooterLegalPress}'));
  assert.ok(app.includes('onFooterLegalPress={() => setLegalVisible(true)}'));
  assert.ok(!screen.includes('scriptOverlayText'));
});


test('v6 keeps original Highlights, Featured Video and Shop My Favorites section positions without demo records', () => {
  assert.ok(screen.includes('No highlights yet'));
  assert.ok(screen.includes('No featured video yet'));
  assert.ok(screen.includes('No favorites yet'));
  assert.ok(screen.includes('TWO_COL_CARD_W'));
  assert.ok(screen.includes('style={[styles.highlightEmptyCard, { width: TWO_COL_CARD_W }]}'));
  assert.ok(!screen.includes('width: TWO_COL_CARD_W * 2 + GRID_GAP'));
  assert.ok(screen.includes('sectionPad: { paddingHorizontal: HORIZONTAL_PAD, marginBottom: 16 }'));
  assert.ok(!screen.includes('sectionPad: { paddingHorizontal: HORIZONTAL_PAD, marginTop: 18, marginBottom: 2 }'));
  assert.ok(screen.includes('featuredCard'));
  assert.ok(screen.includes('Shop My Favorites'));
  assert.ok(screen.includes('<View style={{ flex: 1 }}>\n                <Text style={styles.emptySectionText}>No favorites yet</Text>'));
  assert.ok(screen.includes('{showPosts && ('));
  assert.ok(!screen.includes('favoriteItems.map'));
  assert.ok(!screen.includes('featuredVideo.videoUrl'));
  assert.ok(!screen.includes('profile.highlights.map'));
});


test('v6 Edit Profile modal preserves original kit sheet, input and footer proportions', () => {
  assert.ok(editModal.includes("maxHeight: '90%'"));
  assert.ok(editModal.includes('borderTopLeftRadius: 24'));
  assert.ok(editModal.includes('padding: 18, paddingBottom: 32'));
  assert.ok(editModal.includes('field: { gap: 0, marginBottom: 0 }'));
  assert.ok(editModal.includes('fontSize: 12,\n    fontWeight: \'700\',\n    letterSpacing: 0.4,\n    marginTop: 12,\n    marginBottom: 8,'));
  assert.ok(editModal.includes('paddingHorizontal: 12,'));
  assert.ok(editModal.includes('paddingVertical: 10,'));
  assert.ok(editModal.includes('fontSize: 13,'));
  assert.ok(editModal.includes('flexDirection: ' + "'row'" + ', gap: 10, padding: 14,'));
  assert.ok(editModal.includes('flex: 1.5, paddingVertical: 12, borderRadius: 12,'));
  assert.ok(editModal.includes("backgroundColor: EspressoGoldTheme.colors.canvasBase,"));
});


test('accepted followers hydrate private profile details only after the database permits profile access', () => {
  assert.ok(app.includes("const identityColumns = isPrivateLocked"));
  assert.ok(app.includes("? 'public_user_id'"));
  assert.ok(app.includes("bio, profession_category, website_url, account_type, business_name, business_category, business_description"));
  assert.ok(app.includes("if (!isPrivateLocked && identityRow) setOtherProfileDetails({ ...selectedProfile, ...identityRow });"));
  assert.ok(app.includes("const legacyIdentityColumns = isPrivateLocked"));
  assert.ok(app.includes("? 'public_user_id'"));
  assert.ok(app.includes("const visitorDetails = otherProfileDetails?.id === selectedProfile.id ? otherProfileDetails : selectedProfile;"));
  assert.ok(app.includes("bio={visitorDetails.bio}"));
  assert.ok(app.includes("website={visitorDetails.website_url}"));
  assert.ok(app.includes("const raw = (otherProfileReady ? visitorDetails.website_url : null) || '';"));
  assert.ok(app.includes("tagline={otherProfileReady ? visitorDetails.profession_category : null}"));
  assert.ok(app.includes("businessName={visitorDetails.business_name}"));
  assert.ok(app.includes("setOtherProfileDetails(null);"));
});

test('visitor profile data is bound to the currently selected profile before rendering', () => {
  assert.ok(app.includes('const [otherProfileLoadedForId, setOtherProfileLoadedForId] = useState<string | null>(null);'));
  assert.ok(app.includes('setOtherProfileLoadedForId(null);'));
  assert.ok(app.includes('const otherProfileReady = otherProfileLoadedForId === selectedProfile.id;'));
  for (const guard of [
    'media={otherProfileReady ? otherProfileMedia.covers : []}',
    'avatar={otherProfileReady ? otherProfileMedia.avatar : null}',
    'facebook={otherProfileReady ? otherSocialLinks.facebook : \'\'}',
    'statsFollowing={otherProfileReady ? otherFollowingCount : 0}',
    'statsFans={otherProfileReady ? otherFollowerCount : 0}',
    'postsCount={otherProfileReady ? otherProfileContent.posts.length : 0}',
    'videosCount={otherProfileReady ? otherProfileContent.videos.length : 0}',
    'latestPosts={!otherProfileReady || loadingOtherProfile',
    'postsContent={!otherProfileReady || loadingOtherProfile',
    'videosContent={!otherProfileReady || loadingOtherProfile',
  ]) assert.ok(app.includes(guard), guard);
  assert.ok(app.includes('setOtherProfileLoadedForId(selectedProfile.id);'));
});

test('only the owner profile exposes the edit entry point and visitor profile has no owner ID callback', () => {
  const ownerStart = app.indexOf('const Profile = () => (');
  const visitorStart = app.indexOf('const OtherProfileScreen = () => {');
  const feedStart = app.indexOf('const PublicFeedScreen = () => {', visitorStart);
  assert.ok(ownerStart >= 0 && visitorStart > ownerStart && feedStart > visitorStart);
  const ownerSource = app.slice(ownerStart, visitorStart);
  const visitorSource = app.slice(visitorStart, feedStart);
  assert.ok(ownerSource.includes('onChangePublicUserId={openPublicUserIdChange}'));
  assert.ok(ownerSource.includes('isOwner'));
  assert.ok(visitorSource.includes('<SharedProfileScreen'));
  assert.ok(!visitorSource.includes('onChangePublicUserId='));
  assert.ok(!visitorSource.includes('isOwner'));
  assert.ok(screen.includes('{isOwner && ('));
  assert.ok(screen.includes('onPress={onEdit}'));
  assert.ok(screen.includes('isOwner && onChangePublicUserId && ('));
});
