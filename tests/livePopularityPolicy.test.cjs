const test = require('node:test');
const assert = require('node:assert/strict');

let rankLiveCreators;
test.before(async () => {
  ({ rankLiveCreators } = await import('../supabase/functions/_shared/livePopularity.mjs'));
});

const creator = (userId, avgConcurrentViewers, watchTimeSeconds, engagedUniqueViewers) => ({
  userId, avgConcurrentViewers, watchTimeSeconds, engagedUniqueViewers,
});

test('uses an equal-weight average of normalized concurrent, watch-time and engagement percentiles', () => {
  const ranked = rankLiveCreators([
    creator('a', 10, 100, 5),
    creator('b', 20, 100, 5),
    creator('c', 10, 300, 5),
  ]);
  const a = ranked.find((item) => item.userId === 'a');
  assert.equal(a.concurrentPercentile, 25);
  assert.equal(a.watchTimePercentile, 25);
  assert.equal(a.engagementPercentile, 50);
  assert.equal(a.popularityScore, 100 / 3);
});

test('qualifies exactly the top ceil(10%) of the cohort with deterministic ordering', () => {
  const input = Array.from({ length: 11 }, (_, index) =>
    creator(String(index + 1).padStart(2, '0'), index + 1, (index + 1) * 100, index + 1)
  );
  const ranked = rankLiveCreators(input);
  assert.equal(ranked.filter((item) => item.isPopular).length, 2);
  assert.equal(ranked[0].userId, '11');
  assert.equal(ranked[0].rank, 1);
});

test('treats identical metric values as tied percentile ranks', () => {
  const ranked = rankLiveCreators([
    creator('a', 10, 20, 30),
    creator('b', 10, 20, 30),
    creator('c', 10, 20, 30),
  ]);
  for (const item of ranked) {
    assert.equal(item.concurrentPercentile, 50);
    assert.equal(item.watchTimePercentile, 50);
    assert.equal(item.engagementPercentile, 50);
    assert.equal(item.popularityScore, 50);
  }
  assert.deepEqual(ranked.map((item) => item.userId), ['a', 'b', 'c']);
});

test('does not mutate the source candidates', () => {
  const input = [creator('a', 1, 2, 3), creator('b', 4, 5, 6)];
  const snapshot = structuredClone(input);
  rankLiveCreators(input);
  assert.deepEqual(input, snapshot);
});

test('rejects duplicate identities, negative metrics and invalid thresholds', () => {
  assert.throws(() => rankLiveCreators([creator('a', 1, 2, 3), creator('a', 4, 5, 6)]), /Duplicate creator/);
  assert.throws(() => rankLiveCreators([creator('a', -1, 2, 3)]), /Invalid avgConcurrentViewers/);
  assert.throws(() => rankLiveCreators([], 0), /topPercent/);
});

test('returns an empty list for an empty cohort and handles a single verified creator', () => {
  assert.deepEqual(rankLiveCreators([]), []);
  const [only] = rankLiveCreators([creator('solo', 0, 0, 0)]);
  assert.equal(only.isPopular, true);
  assert.equal(only.popularityScore, 100);
});
