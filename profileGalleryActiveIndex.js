function getProfileGalleryActiveIndex(offsetX, pageWidth, itemCount) {
  if (!Number.isFinite(offsetX) || !Number.isFinite(pageWidth) || pageWidth <= 0 ||
      !Number.isInteger(itemCount) || itemCount <= 0) return -1;
  return Math.max(0, Math.min(itemCount - 1, Math.round(Math.max(0, offsetX) / pageWidth)));
}

function clampProfileGalleryActiveIndex(activeIndex, itemCount) {
  if (!Number.isInteger(itemCount) || itemCount < 0) return -1;
  if (itemCount === 0) return -1;
  if (!Number.isInteger(activeIndex)) return 0;
  if (activeIndex < 0) return activeIndex;
  return Math.min(activeIndex, itemCount - 1);
}

module.exports = { getProfileGalleryActiveIndex, clampProfileGalleryActiveIndex };
