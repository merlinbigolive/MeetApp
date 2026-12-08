const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildProfileV6SocialLinks,
  buildProfileV6Website,
  normalizeProfileV6Url,
} = require('../profileV6SocialLinks');

test('maps all seven MEEi social fields into the v6 icon-row data shape', () => {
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
    'facebook', 'instagram', 'snapchat', 'youtube', 'tiktok', 'x', 'twitch',
  ]);
  assert.equal(links[0].url, 'https://facebook.com/creator');
  assert.equal(links[6].url, 'https://twitch.tv/creator');
  assert.ok(links.every(link => link.enabled && link.url.startsWith('https://')));
});

test('omits empty links so no inactive social icon can be opened', () => {
  assert.deepEqual(buildProfileV6SocialLinks({ instagram: '', facebook: null }), []);
});

test('normalizes bare domains and preserves explicit URL schemes', () => {
  assert.equal(normalizeProfileV6Url('creator.example/path'), 'https://creator.example/path');
  assert.equal(normalizeProfileV6Url('http://creator.example'), 'http://creator.example');
  assert.equal(normalizeProfileV6Url(''), '');
});

test('keeps Website as a separate v6 profile link rather than a social platform', () => {
  assert.equal(buildProfileV6Website({ website: 'my-site.example' }), 'https://my-site.example');
  assert.equal(buildProfileV6Website({ website: '' }), '');
});
