const test = require('node:test');
const assert = require('node:assert/strict');
const { validateProfile, normalizeSafeWebsiteUrl } = require('../profileValidation');

const validProfile = {
  name: 'MEEi Creator',
  username: 'mcr8',
  bio: 'Hello from MEEi',
  accountType: 'personal',
  businessName: '',
  businessCategory: '',
  businessDescription: '',
  website: 'https://example.com',
  facebook: 'https://facebook.com/creator', instagram: 'https://instagram.com/creator',
  snapchat: 'https://snapchat.com/add/creator', youtube: 'https://youtube.com/@creator',
  tiktok: 'https://www.tiktok.com/@creator', x: 'https://x.com/creator', twitch: 'https://www.twitch.tv/creator',
};

const validate = (overrides = {}) => validateProfile({ ...validProfile, ...overrides });

test('accepts a valid personal profile', () => assert.equal(validate(), null));
test('accepts the minimum and maximum username lengths', () => {
  assert.equal(validate({ username: 'abcd' }), null);
  assert.equal(validate({ username: '123456' }).title, 'Username reserved');
  assert.equal(validate({ username: 'a'.repeat(6) }), null);
});
test('rejects an empty or overlong display name', () => {
  assert.equal(validate({ name: '' }).title, 'Check display name');
  assert.equal(validate({ name: 'a'.repeat(41) }).title, 'Check display name');
});
test('rejects usernames outside the allowed format or length', () => {
  for (const username of ['abc', 'a'.repeat(7), 'bad-name', 'UPPERCASE', 'ab_cd', 'a b c d']) {
    assert.equal(validate({ username }).title, 'Check username');
  }
});
test('blocks official and moderation usernames, including numbered MEEi names', () => {
  for (const username of ['meei', 'meei1', '123456']) {
    assert.equal(validate({ username }).title, 'Username reserved');
  }
});
test('allows a bio of 300 characters and rejects 301', () => {
  assert.equal(validate({ bio: 'a'.repeat(300) }), null);
  assert.equal(validate({ bio: 'a'.repeat(301) }).title, 'Bio too long');
});
test('requires business name and category for business accounts', () => {
  assert.equal(validate({ accountType: 'business' }).title, 'Business details required');
  assert.equal(validate({ accountType: 'business', businessName: 'Cafe M', businessCategory: 'Food' }), null);
});
test('enforces business field length limits', () => {
  assert.equal(validate({ businessName: 'a'.repeat(81) }).title, 'Business details too long');
  assert.equal(validate({ businessCategory: 'a'.repeat(61) }).title, 'Business details too long');
  assert.equal(validate({ businessDescription: 'a'.repeat(501) }).title, 'Business details too long');
});
test('accepts bare domains and HTTP(S) website URLs', () => {
  assert.equal(validate({ website: 'example.com' }), null);
  assert.equal(validate({ website: 'http://example.com/about' }), null);
  assert.equal(validate({ website: 'https://example.co/path?x=1' }), null);
});
test('rejects malformed website addresses', () => {
  for (const website of ['not a url', 'https://', 'ftp://example.com']) {
    assert.equal(validate({ website }).title, 'Check website');
  }
});

test('accepts official platform URLs for the four supported social links', () => {
  assert.equal(validate(), null);
  assert.equal(validate({ facebook: 'fb.com/creator' }), null);
  assert.equal(validate({ youtube: 'https://youtu.be/creator' }), null);
});

test('accepts official TikTok, X and Twitch profile URLs', () => {
  assert.equal(validate({ tiktok: 'tiktok.com/@creator' }), null);
  assert.equal(validate({ x: 'https://twitter.com/creator' }), null);
  assert.equal(validate({ twitch: 'https://www.twitch.tv/creator' }), null);
});

test('rejects malformed or mismatched TikTok, X and Twitch links', () => {
  assert.equal(validate({ tiktok: 'https://tiktok.com.evil.example/@creator' }).title, 'Check TikTok link');
  assert.equal(validate({ x: 'javascript:alert(1)' }).title, 'Check X link');
  assert.equal(validate({ twitch: 'ftp://twitch.tv/creator' }).title, 'Check Twitch link');
});

test('rejects links that do not belong to the selected social platform', () => {
  assert.equal(validate({ facebook: 'https://fake-facebook.example/creator' }).title, 'Check Facebook link');
  assert.equal(validate({ instagram: 'javascript:alert(1)' }).title, 'Check Instagram link');
  assert.equal(validate({ snapchat: 'ftp://snapchat.com/creator' }).title, 'Check Snapchat link');
  assert.equal(validate({ youtube: 'https://youtube.com.evil.example/@creator' }).title, 'Check YouTube link');
});

test('normalizes safe owner and visitor website URLs before opening', () => {
  assert.equal(normalizeSafeWebsiteUrl('creator.example/path'), 'https://creator.example/path');
  assert.equal(normalizeSafeWebsiteUrl('http://creator.example'), 'http://creator.example/');
  assert.equal(normalizeSafeWebsiteUrl('https://creator.example'), 'https://creator.example/');
});

test('rejects unsafe, malformed, credential-bearing and non-web website URLs', () => {
  for (const value of [
    '', 'javascript:alert(1)', 'data:text/html,hello', 'ftp://creator.example',
    'https://user:pass@creator.example', 'https://', 'not a valid url',
    'https:\\\\evil.example',
  ]) assert.equal(normalizeSafeWebsiteUrl(value), null, value);
});

test('both owner and visitor website handlers use the shared safe URL validator', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  assert.ok(app.includes("import { isAllowedSocialUrl, normalizeSafeWebsiteUrl, validateProfile } from './profileValidation';"));
  assert.ok(app.includes('const url = normalizeSafeWebsiteUrl(website);'));
  assert.ok(app.includes('const url = normalizeSafeWebsiteUrl(raw);'));
});
