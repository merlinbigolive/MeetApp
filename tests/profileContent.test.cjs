const test = require('node:test');
const assert = require('node:assert/strict');
const { getProfileContentByTab } = require('../profileContent');

test('separates landscape Videos from mixed Posts and Reels', () => {
  const input = [
    { id: 'reel', post_type: 'video', content_category: 'reels', created_at: '2026-12-01T10:00:00Z' },
    { id: 'long', post_type: 'video', content_category: 'videos', created_at: '2026-12-02T10:00:00Z' },
    { id: 'photo', post_type: 'photo', content_category: 'videos', created_at: '2026-12-03T10:00:00Z' },
    { id: 'funny', post_type: 'video', content_category: 'funny', created_at: '2026-12-04T10:00:00Z' },
  ];
  const result = getProfileContentByTab(input);
  assert.deepEqual(result.posts.map(item => item.id), ['funny', 'photo', 'reel']);
  assert.deepEqual(result.videos.map(item => item.id), ['long']);
});

test('sorts each profile tab newest first without mutating its input', () => {
  const input = [
    { id: 'old', post_type: 'photo', created_at: '2026-01-01T00:00:00Z' },
    { id: 'new', post_type: 'photo', created_at: '2026-02-01T00:00:00Z' },
  ];
  const result = getProfileContentByTab(input);
  assert.deepEqual(result.posts.map(item => item.id), ['new', 'old']);
  assert.deepEqual(input.map(item => item.id), ['old', 'new']);
});

test('handles missing and invalid timestamps safely', () => {
  const result = getProfileContentByTab([
    { id: 'unknown', post_type: 'photo', created_at: null },
    { id: 'dated', post_type: 'photo', created_at: '2026-01-01T00:00:00Z' },
  ]);
  assert.deepEqual(result.posts.map(item => item.id), ['dated', 'unknown']);
});
