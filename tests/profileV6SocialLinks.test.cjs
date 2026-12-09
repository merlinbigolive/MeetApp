const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildProfileV6SocialLinks,
  buildProfileV6Website,
  normalizeProfileV6Url,
} = require('../profileV6SocialLinks');

test('maps all eight MEEi social and website fields into the v6 icon-row data shape', () => {
  const links = buildProfileV6SocialLinks({
    facebook: 'facebook.com/creator',
    instagram: 'https://instagram.com/creator',
    snapchat: 'snapchat.com/add/creator',
    youtube: 'youtube.com/@creator',
    tiktok: 'tiktok.com/@creator',
    x: 'x.com/creator',
    twitch: 'twitch.tv/creator',
    website: 'creator.example',
  });
  assert.deepEqual(links.map(link => link.id), [
    'facebook', 'instagram', 'snapchat', 'youtube', 'tiktok', 'x', 'twitch', 'website',
  ]);
  assert.equal(links[0].url, 'https://facebook.com/creator');
  assert.equal(links[6].url, 'https://twitch.tv/creator');
  assert.equal(links[7].url, 'https://creator.example');
  assert.ok(links.every(link => link.enabled && link.url.startsWith('https://')));
});

test('keeps all eight icons visible but disables links with empty URLs', () => {
  const links = buildProfileV6SocialLinks({ instagram: '', facebook: null });
  assert.equal(links.length, 8);
  assert.ok(links.every(link => !link.enabled && link.url === ''));
});

test('normalizes bare domains and preserves explicit URL schemes', () => {
  assert.equal(normalizeProfileV6Url('creator.example/path'), 'https://creator.example/path');
  assert.equal(normalizeProfileV6Url('http://creator.example'), 'http://creator.example');
  assert.equal(normalizeProfileV6Url(''), '');
});

test('keeps Website URL normalization available as a separate helper', () => {
  assert.equal(buildProfileV6Website({ website: 'my-site.example' }), 'https://my-site.example');
  assert.equal(buildProfileV6Website({ website: '' }), '');
});
