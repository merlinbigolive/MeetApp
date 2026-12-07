const test = require('node:test');
const assert = require('node:assert/strict');
const {
  claimProfileVideoPlayback,
  releaseProfileVideoPlayback,
  clearProfileVideoPlaybackClaim,
} = require('../profileVideoPlayback');

function makePlayer() {
  return { pauseCount: 0, pause() { this.pauseCount += 1; } };
}

test('claiming a second profile video pauses the previously active player', () => {
  const first = makePlayer();
  const second = makePlayer();
  claimProfileVideoPlayback(first);
  claimProfileVideoPlayback(second);
  assert.equal(first.pauseCount, 1);
  assert.equal(second.pauseCount, 0);
  releaseProfileVideoPlayback(second);
});

test('a stale player stop cannot clear the newer active player claim', () => {
  const first = makePlayer();
  const second = makePlayer();
  claimProfileVideoPlayback(first);
  claimProfileVideoPlayback(second);
  clearProfileVideoPlaybackClaim(first);
  const third = makePlayer();
  claimProfileVideoPlayback(third);
  assert.equal(second.pauseCount, 1);
  releaseProfileVideoPlayback(third);
});

test('releasing the active player pauses it and permits a later claim', () => {
  const first = makePlayer();
  claimProfileVideoPlayback(first);
  releaseProfileVideoPlayback(first);
  assert.equal(first.pauseCount, 1);
  const second = makePlayer();
  claimProfileVideoPlayback(second);
  assert.equal(second.pauseCount, 0);
  releaseProfileVideoPlayback(second);
});

test('reclaiming the same player does not pause itself', () => {
  const player = makePlayer();
  claimProfileVideoPlayback(player);
  claimProfileVideoPlayback(player);
  assert.equal(player.pauseCount, 0);
  releaseProfileVideoPlayback(player);
});
