const MIN_LANDSCAPE_RATIO = 1.7;
const MAX_LANDSCAPE_RATIO = 1.85;

function isLandscapeSixteenByNine(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return false;
  const ratio = width / height;
  return ratio >= MIN_LANDSCAPE_RATIO && ratio <= MAX_LANDSCAPE_RATIO;
}

module.exports = { isLandscapeSixteenByNine };
