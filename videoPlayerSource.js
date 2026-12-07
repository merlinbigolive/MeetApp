const playerStates = new WeakMap();

function isValidPlayer(player) {
  return !!player &&
    typeof player.replaceAsync === 'function' &&
    typeof player.seekTo === 'function' &&
    typeof player.pause === 'function' &&
    typeof player.play === 'function';
}

/**
 * Replace a signed media URL without needlessly resetting the user's playback
 * position or changing whether playback was active before the refresh.
 *
 * Calls for the same player are serialized. If a newer URL arrives while an
 * earlier replacement is in flight, only the newest URL restores playback.
 */
function replaceVideoPlayerSource(player, source) {
  if (!isValidPlayer(player)) {
    return Promise.reject(new TypeError('A compatible expo-video player is required.'));
  }
  if (typeof source !== 'string' || !source.trim()) {
    return Promise.reject(new TypeError('A non-empty media source URL is required.'));
  }

  let state = playerStates.get(player);
  if (!state) {
    state = {
      requestedSource: null,
      sequence: 0,
      tail: Promise.resolve(),
      snapshot: null,
    };
    playerStates.set(player, state);
  }

  if (state.requestedSource === source) {
    return state.tail.then(() => ({ status: 'unchanged' }));
  }

  if (!state.snapshot) {
    const currentTime = Number(player.currentTime);
    state.snapshot = {
      currentTime: Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0,
      wasPlaying: player.playing === true,
    };
  }

  state.requestedSource = source;
  const sequence = ++state.sequence;

  const operation = async () => {
    if (sequence !== state.sequence) return { status: 'superseded' };
    try {
      player.pause();
      await player.replaceAsync(source);
      if (sequence !== state.sequence) return { status: 'superseded' };

      const snapshot = state.snapshot;
      if (snapshot && snapshot.currentTime > 0) {
        await player.seekTo(snapshot.currentTime);
      }
      if (sequence !== state.sequence) return { status: 'superseded' };
      if (snapshot?.wasPlaying) player.play();
      return { status: 'replaced' };
    } catch (error) {
      if (sequence !== state.sequence) return { status: 'superseded' };
      state.requestedSource = null;
      throw error;
    } finally {
      if (sequence === state.sequence) state.snapshot = null;
    }
  };

  state.tail = state.tail.then(operation, operation);
  return state.tail;
}

module.exports = { replaceVideoPlayerSource };
