const PROFILE_MEDIA_GALLERY_LIMIT = 3;

function canAddProfileMedia(currentCount) {
  return Number.isInteger(currentCount) && currentCount >= 0 && currentCount < PROFILE_MEDIA_GALLERY_LIMIT;
}

function getNextProfileMediaPosition(occupiedPositions) {
  const occupied = new Set(
    (Array.isArray(occupiedPositions) ? occupiedPositions : [])
      .filter(position => Number.isInteger(position) && position >= 0 && position < PROFILE_MEDIA_GALLERY_LIMIT)
  );
  for (let position = 0; position < PROFILE_MEDIA_GALLERY_LIMIT; position += 1) {
    if (!occupied.has(position)) return position;
  }
  return -1;
}

module.exports = {
  PROFILE_MEDIA_GALLERY_LIMIT,
  canAddProfileMedia,
  getNextProfileMediaPosition,
};
