const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const galleryStart = app.indexOf('function ProfileEdgeGallery(');
const galleryEnd = app.indexOf('function FeedVideoMedia(', galleryStart);
const gallery = app.slice(galleryStart, galleryEnd);
const sharedStart = app.indexOf('const SharedProfileScreen = (');
const sharedEnd = app.indexOf('const handleProfileScroll =', sharedStart);
const shared = app.slice(sharedStart, sharedEnd);
const ownStart = app.indexOf('const Profile = () => (');
const ownEnd = app.indexOf('const OtherProfileScreen = () => {', ownStart);
const own = app.slice(ownStart, ownEnd);
const visitorStart = ownEnd;
const visitorEnd = app.indexOf('const PublicFeedScreen = () =>', visitorStart);
const visitor = app.slice(visitorStart, visitorEnd);

test('profile hero is edge-to-edge, capped at four items, and has no circular avatar', () => {
  assert.match(gallery, /slice\(0, 4\)/);
  assert.match(gallery, /pagingEnabled/);
  assert.match(gallery, /active=\{index === activeIndex\}/);
  assert.doesNotMatch(shared, /avatarWrap|avatarImage|avatarFallback/);
});

test('only the owner receives the gallery upload control', () => {
  assert.match(own, /isOwner=\{true\}/);
  assert.match(own, /onAddMedia=\{\(\) => void chooseMedia\('cover'\)\}/);
  assert.match(visitor, /isOwner=\{false\}/);
  assert.doesNotMatch(visitor, /onAddMedia=/);
});

test('profile media removal is owner-only and uses the guarded delete flow', () => {
  assert.match(gallery, /onRemove\?: \(index: number\) => void/);
  assert.match(gallery, /isOwner && onRemove && activeMediaIndex >= 0/);
  assert.match(shared, /onRemoveMedia\?: \(index: number\) => void/);
  assert.match(own, /onRemoveMedia=\{\(index\) => Alert\.alert/);
  assert.match(own, /removeMedia\('cover', index\)/);
  assert.doesNotMatch(visitor, /onRemoveMedia=/);
});

test('Public User ID is centered separately and Change ID is owner-only', () => {
  assert.match(shared, /ID : \{profilePublicUserId\}/);
  assert.match(shared, /!!onChangePublicUserId && <Pressable/);
  assert.match(own, /onChangePublicUserId=\{openPublicUserIdChange\}/);
  assert.doesNotMatch(visitor, /onChangePublicUserId=/);
});

test('normal profile content has one POSTS section and no VIDEOS tab', () => {
  assert.match(shared, /SharedProfilePosts count=\{postsCount\}/);
  assert.match(shared, />POSTS</);
  assert.doesNotMatch(shared, /VIDEOS|activeTab|tabBar/);
});

test('owner profile action row contains only owner controls', () => {
  const actionsStart = own.indexOf('identityActions={');
  const actionsEnd = own.indexOf('    >\\n      <View style={s.profileBody}>', actionsStart);
  const ownerActions = own.slice(actionsStart, actionsEnd);
  assert.match(ownerActions, /Edit Profile/);
  assert.match(ownerActions, /Settings/);
  assert.doesNotMatch(ownerActions, /toggleFollow|openChat|selectedProfile|busy|pending/);
});

test('gallery remove callback is passed through and destructured', () => {
  assert.match(gallery, /function ProfileEdgeGallery\\(\\{ media, onOpen, isOwner, onAdd, onRemove,/);
  assert.match(shared, /onRemove=\\{onRemoveMedia\\}/);
});

test('visitor Follow and Message controls call app actions, not placeholder alerts', () => {
  assert.match(visitor, /onPress=\{\(\) => void toggleFollow\(selectedProfile\)\}/);
  assert.match(visitor, /onPress=\{\(\) => void openChat\(selectedProfile\)\}/);
  assert.doesNotMatch(visitor, /Follow action will work|Messaging will work after/);
});

test('profile stats do not fabricate wallet balances or relabel Likes as Beans or Diamonds', () => {
  assert.match(shared, />FANS</);
  assert.match(shared, />FOLLOWING</);
  assert.doesNotMatch(shared, /Beans|Diamonds|Likes/);
});

test('profile presentation uses the approved server-selected theme palette with a safe default', () => {
  assert.match(shared, /profileTheme = 'white'/);
  assert.match(shared, /resolveProfileThemePalette\(profileTheme\)/);
  assert.match(shared, /resolvePublicUserIdColor\(profileTheme\)/);
});
