const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "..", "App.tsx"), "utf8");

test("profile keeps the edge-to-edge media gallery and premium identity/content cards", () => {
  assert.ok(app.includes("<ProfileEdgeGallery") && app.includes("media={media}") && app.includes("onOpen={setViewer}"));
  assert.ok(app.includes("marginTop: 12, marginHorizontal: 14, backgroundColor: C.panel, borderRadius: 24"));
  assert.ok(app.includes("profileContentSection, { marginHorizontal: 14"));
});

test("public numeric/custom ID is read safely and shown with owner-only Change ID action", () => {
  assert.ok(app.includes(".select('public_user_id').eq('id', userId).maybeSingle()"));
  assert.ok(app.includes(".select('public_user_id').eq('id', selectedProfile.id).maybeSingle()"));
  assert.ok(app.includes("ID : {profilePublicUserId}"));
  assert.ok(app.includes("accessibilityLabel=\"Change Public User ID\""));
  assert.ok(app.includes("isOwnProfile"));
  assert.ok(app.includes("secure server-side ID change workflow is not active yet"));
});

test("only approved Verified profiles receive VIP tabs and marquee editing", () => {
  assert.ok(app.includes("vipActive={vipProfileActive && vipBlueTickApproved}"));
  assert.ok(app.includes("{vipActive ? ("));
  assert.ok(app.includes("{vipProfileActive && vipBlueTickApproved ? <>"));
  assert.ok(app.includes("canEditMarquee={isOwnProfile && vipProfileActive && vipBlueTickApproved}"));
});

test("Edit Profile keeps the approved concise field set", () => {
  for (const label of ["Profile Type", "Name", "User ID", "Bio", "Website", "Public Account", "Private Account", "Marquee Scrolling"]) {
    assert.ok(app.includes(">" + label + "</Text>"), "Missing Edit Profile field: " + label);
  }
});

test("profile media remains a four-slot Reels-style inverted-U gallery with autoplay", () => {
  assert.ok(app.includes("PROFILE_MEDIA_GALLERY_LIMIT"));
  assert.ok(app.includes(".slice(0, PROFILE_MEDIA_GALLERY_LIMIT)"));
  assert.ok(app.includes("index === activeIndex ? 18 : 6"));
  assert.ok(app.includes("const archOpeningWidth = Math.round(width * 0.56)"));
  assert.ok(app.includes("borderTopLeftRadius: Math.round(archOpeningWidth / 2)"));
  assert.ok(app.includes("borderTopRightRadius: Math.round(archOpeningWidth / 2)"));
  assert.ok(app.includes("if (active) player.play();"));
  assert.ok(app.includes("p.loop = true; p.muted = true;"));
});

test("profile website links are normalized and restricted to HTTP(S)", () => {
  assert.ok(app.includes("const raw = String(website || '').trim()"));
  assert.ok(app.includes("/^https?:\\/\\//i.test(raw)"));
  assert.ok(app.includes("/^https?:\\/\\/[^\\s]+$/i.test(url)"));
  assert.ok(app.includes("Website unavailable"));
});

test("visitor Follow and Message actions use existing backend flows", () => {
  assert.ok(app.includes("onPress={() => toggleFollow(selectedProfile)}"));
  assert.ok(app.includes("onPress={() => void openChat(selectedProfile)}"));
  assert.ok(app.includes("request_profile_follow"));
  assert.ok(app.includes("Following"));
  assert.ok(app.includes("Requested · Cancel"));
});

test("profile stats expose Fans, Following, Beans and Diamonds without fabricated balances", () => {
  for (const label of ["Fans", "Following", "Beans", "Diamonds"]) {
    assert.ok(app.includes("statLabel}>" + label + "</Text>"), "Missing profile stat: " + label);
  }
  assert.ok(app.includes("<Text style={s.statNum}>—</Text>"));
});

test("normal profiles show one POSTS section while only approved VIP profiles get tabs", () => {
  assert.ok(app.includes("{vipActive ? ("));
  assert.ok(app.includes("<Text style={s.sectionTitle}>POSTS</Text>"));
  assert.ok(app.includes("vipActive={vipProfileActive && vipBlueTickApproved}"));
  assert.ok(app.includes("vipActive={!!otherVipProfile?.vip_profile_active && !!otherVipProfile?.vip_blue_tick_approved}"));
});


test("profile exposes optional public social links with a separate owner editor", () => {
  for (const field of ["facebook_url", "instagram_url", "snapchat_url", "youtube_url", "x_url"]) {
    assert.ok(app.includes(field), "Missing social URL field: " + field);
  }
  for (const label of ["Facebook URL", "Instagram URL", "Snapchat URL", "YouTube URL", "X Link"]) {
    assert.ok(app.includes(label), "Missing social link editor: " + label);
  }
  assert.ok(app.includes('accessibilityLabel="X Link"'));
  assert.ok(app.includes("onManageSocialLinks"));
  assert.ok(app.includes("Social links not saved"));
});


test("private visitor profiles do not expose social links or bio before follow approval", () => {
  assert.ok(app.includes("bio={!selectedProfile.is_private || following ? selectedProfile.bio : null}"));
  assert.ok(app.includes("website={!selectedProfile.is_private || following ? selectedProfile.website_url : null}"));
  assert.ok(app.includes("socialLinks={!selectedProfile.is_private || following ?"));
});


test("profile gallery uses the correct premium empty state for owner, visitor and private profiles", () => {
  assert.ok(app.includes("emptyMessage={privateLabel && !profileIsOwn ? 'This profile is private'"));
  assert.ok(app.includes("emptyMessage={privateLabel && !profileIsOwn ? 'This profile is private' : profileIsOwn ? 'Add profile photos or videos' : 'No profile media yet'}"));
});

test("approved VIP profile separates landscape Videos without hiding photo posts or Reels", () => {
  assert.ok(app.includes("post.post_type === 'video' && post.content_category === 'videos'"), "VIDEOS must contain only video posts in the Videos category");
  assert.ok(app.includes("!(post.post_type === 'video' && post.content_category === 'videos')"), "VIP POSTS must exclude only long-form video posts, not photos or Reels");
  assert.ok(app.includes("durationMs: typeof asset.duration === 'number' ? asset.duration : undefined"));
  assert.ok(app.includes("videoMaxDuration: createCategory === 'videos' ? 900 : 60"));
  assert.ok(app.includes("createCategory === 'videos' ? 15 * 60 * 1000 : 60 * 1000"));
  assert.ok(app.includes("Videos can be up to 15 minutes long."));
  assert.ok(app.includes("Reels and other short-video categories can be up to 60 seconds long."));
  assert.ok(app.includes("postsCount={ownPublishedPosts.filter(post => !(vipProfileActive && vipBlueTickApproved) || !(post.post_type === 'video' && post.content_category === 'videos')).length}"));
  assert.ok(app.includes("postsCount={otherPublishedPosts.filter(post => !(otherVipProfile?.vip_profile_active && otherVipProfile?.vip_blue_tick_approved) || !(post.post_type === 'video' && post.content_category === 'videos')).length}"));
  assert.ok(app.includes("!(vipProfileActive && vipBlueTickApproved) || !(post.post_type === 'video' && post.content_category === 'videos')"), "Normal profiles must retain their single mixed Posts feed");
  assert.ok(app.includes("!(otherVipProfile?.vip_profile_active && otherVipProfile?.vip_blue_tick_approved) || !(post.post_type === 'video' && post.content_category === 'videos')"), "Unverified visitor profiles must retain their single mixed Posts feed");
});

test("video view counts are loaded and shown on profile cards and the public feed", () => {
  assert.ok(app.includes("view_count: number"));
  assert.ok(app.includes("view_count: Number(engagement?.view_count || 0)"));
  assert.ok(app.includes("view_count: Number(item?.view_count || 0)"));
  assert.ok(app.includes("post.view_count.toLocaleString()"));
  assert.ok(app.includes("post.post_type === 'video' && <View"));
  assert.ok(app.includes("onView={() => void recordPostView(post.id)}"));
  assert.ok(app.includes("visibilityRatio >= 0.25"));
});

test("profile post engagement returns privacy-filtered unique view totals", () => {
  const sql = fs.readFileSync(path.join(__dirname, "..", "supabase_profile_post_view_counts_setup.sql"), "utf8");
  assert.ok(sql.includes("drop function if exists public.get_profile_post_engagement(uuid[])"));
  assert.ok(sql.includes("view_count bigint"));
  assert.ok(sql.includes("from public.post_views pv"));
  assert.ok(sql.includes("not public.is_blocked_for_current_user(p.user_id)"));
  assert.ok(sql.includes("p.visibility = 'public'"));
  assert.ok(sql.includes("p.visibility = 'followers'"));
  assert.ok(sql.includes("create or replace function public.record_public_post_view"));
  assert.ok(sql.includes("not public.is_blocked_for_current_user(p.user_id)"));
  assert.ok(sql.includes("on conflict (post_id, viewer_id) do update"));
});


test("public long-video cards expose creator identity, unique views, likes and comments", () => {
  assert.ok(app.includes("creator_username?: string"));
  assert.ok(app.includes("fetchPostCommentCounts(rows.map(row => row.id))"));
  assert.ok(app.includes(".eq('user_id', viewerId).in('post_id', rows.map(row => row.id))"), "Video like state must belong to the signed-in viewer only");
  assert.ok(app.includes("{video.view_count.toLocaleString()} views"));
  assert.ok(app.includes("{video.like_count.toLocaleString()}"));
  assert.ok(app.includes("{video.comment_count.toLocaleString()}"));
  assert.ok(app.includes("openPostComments({ ...video, post_type:'video', visibility:'public'"));
});


test("long-form video cards keep landscape 16:9 media and show creator identity", () => {
  assert.ok(app.includes("longVideoThumb:{width:144,height:81"));
  assert.ok(app.includes("longVideoThumbFallback:{width:144,height:81"));
  assert.ok(app.includes("{video.creator_display_name} · @{video.creator_username}"));
});
