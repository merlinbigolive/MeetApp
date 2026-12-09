function getProfileContentByTab(posts) {
  const ordered = (Array.isArray(posts) ? posts : []).slice().sort((a, b) => {
    const left = Date.parse(a?.created_at || '') || 0;
    const right = Date.parse(b?.created_at || '') || 0;
    return right - left;
  });
  const videos = ordered.filter(post => post?.post_type === 'video' && post?.content_category === 'videos');
  const postsAndReels = ordered.filter(post => !(post?.post_type === 'video' && post?.content_category === 'videos'));
  return { posts: postsAndReels, videos };
}

module.exports = { getProfileContentByTab };
