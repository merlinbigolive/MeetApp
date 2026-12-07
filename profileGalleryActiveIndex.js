function getProfileGalleryActiveIndex(offsetX, pageWidth, itemCount) {
  if (!Number.isFinite(offsetX) || !Number.isFinite(pageWidth) || pageWidth <= 0 ||
      !Number.isInteger(itemCount) || itemCount <= 0) return -1;
  return Math.max(0, Math.min(itemCount - 1, Math.round(Math.max(0, offsetX) / pageWidth)));
}

module.exports = { getProfileGalleryActiveIndex };
