const test = require('node:test');
const assert = require('node:assert/strict');
const { replaceVideoPlayerSource } = require('../videoPlayerSource');

function makePlayer({ currentTime = 0, playing = false, replaceAsync } = {}) {
  const calls = [];
  let time = currentTime;
  return {
    calls,
    get currentTime() { return time; },
    set currentTime(seconds) { calls.push(['currentTime', seconds]); time = seconds; },
    playing,
    pause() { calls.push('pause'); this.playing = false; },
    async replaceAsync(source) {
      calls.push(['replaceAsync', source]);
      if (replaceAsync) await replaceAsync(source);
    },
    play() { calls.push('play'); this.playing = true; },
  };
}

test('replaces a refreshed URL and restores active playback position', async () => {
  const player = makePlayer({ currentTime: 42.5, playing: true });
  const result = await replaceVideoPlayerSource(player, 'https://signed.example/new');
  assert.deepEqual(result, { status: 'replaced' });
  assert.deepEqual(player.calls, [
    'pause',
    ['replaceAsync', 'https://signed.example/new'],
    ['currentTime', 42.5],
    'play',
  ]);
  assert.equal(player.playing, true);
  assert.equal(player.currentTime, 42.5);
});

test('keeps a paused player paused after source replacement', async () => {
  const player = makePlayer({ currentTime: 13, playing: false });
  await replaceVideoPlayerSource(player, 'https://signed.example/new');
  assert.deepEqual(player.calls, [
    'pause',
    ['replaceAsync', 'https://signed.example/new'],
    ['currentTime', 13],
  ]);
  assert.equal(player.playing, false);
});

test('does not seek when the previous playback position is zero', async () => {
  const player = makePlayer();
  await replaceVideoPlayerSource(player, 'https://signed.example/new');
  assert.deepEqual(player.calls, [
    'pause',
    ['replaceAsync', 'https://signed.example/new'],
  ]);
});

test('serializes rapid refreshes and applies only the latest URL', async () => {
  let releaseFirst;
  const firstReplacement = new Promise(resolve => { releaseFirst = resolve; });
  const player = makePlayer({
    currentTime: 27,
    playing: true,
    replaceAsync: source => source.endsWith('/first') ? firstReplacement : Promise.resolve(),
  });

  const first = replaceVideoPlayerSource(player, 'https://signed.example/first');
  await Promise.resolve();
  const second = replaceVideoPlayerSource(player, 'https://signed.example/second');
  releaseFirst();

  assert.deepEqual(await first, { status: 'superseded' });
  assert.deepEqual(await second, { status: 'replaced' });
  assert.deepEqual(player.calls.filter(call => Array.isArray(call) && call[0] === 'replaceAsync'), [
    ['replaceAsync', 'https://signed.example/first'],
    ['replaceAsync', 'https://signed.example/second'],
  ]);
  assert.deepEqual(player.calls.slice(-2), [['currentTime', 27], 'play']);
  assert.equal(player.playing, true);
});

test('reports the active replacement failure to the caller', async () => {
  const failure = new Error('signed URL rejected');
  const player = makePlayer({ replaceAsync: async () => { throw failure; } });
  await assert.rejects(
    replaceVideoPlayerSource(player, 'https://signed.example/expired'),
    error => error === failure,
  );
});

test('rejects invalid players and empty sources', async () => {
  await assert.rejects(replaceVideoPlayerSource({}, 'https://signed.example/new'), TypeError);
  await assert.rejects(replaceVideoPlayerSource(makePlayer(), '  '), TypeError);
});

test('allows retrying the same URL after a failed replacement', async () => {
  let attempts = 0;
  const player = makePlayer({
    replaceAsync: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('temporary network failure');
    },
  });
  await assert.rejects(replaceVideoPlayerSource(player, 'https://signed.example/retry'));
  assert.deepEqual(
    await replaceVideoPlayerSource(player, 'https://signed.example/retry'),
    { status: 'replaced' },
  );
  assert.equal(attempts, 2);
});
