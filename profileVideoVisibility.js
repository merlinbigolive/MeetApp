function getVerticalVisibilityRatio(itemTop, itemHeight, scrollY, viewportHeight) {
  if (![itemTop, itemHeight, scrollY, viewportHeight].every(Number.isFinite) ||
      itemHeight <= 0 || viewportHeight <= 0) return 0;
  const viewportTop = Math.max(0, scrollY);
  const viewportBottom = viewportTop + viewportHeight;
  const visible = Math.max(0, Math.min(itemTop + itemHeight, viewportBottom) - Math.max(itemTop, viewportTop));
  return Math.max(0, Math.min(1, visible / itemHeight));
}

module.exports = { getVerticalVisibilityRatio };
