let activeProfileVideoPlayer = null;

function claimProfileVideoPlayback(player) {
  if (!player || typeof player.pause !== 'function') {
    throw new Error('A valid profile video player is required.');
  }
  const previous = activeProfileVideoPlayer;
  activeProfileVideoPlayer = player;
  if (previous && previous !== player) previous.pause();
}

function releaseProfileVideoPlayback(player) {
  if (!player || typeof player.pause !== 'function') return;
  player.pause();
  if (activeProfileVideoPlayer === player) activeProfileVideoPlayer = null;
}

function clearProfileVideoPlaybackClaim(player) {
  if (activeProfileVideoPlayer === player) activeProfileVideoPlayer = null;
}

module.exports = {
  claimProfileVideoPlayback,
  releaseProfileVideoPlayback,
  clearProfileVideoPlaybackClaim,
};
