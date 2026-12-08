import React, { useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { EspressoGoldTheme as Theme } from '../profile-v6-kit/theme/espressoGoldTheme';

type ProfileLivePreviewMedia = {
  uri: string;
  type: 'image' | 'video';
  storagePath?: string;
  unavailable?: boolean;
  name?: string;
};

type ProfileLivePreviewLatestPost = {
  id: string;
  title?: string | null;
  media: ProfileLivePreviewMedia;
};

type Props = {
  media: ProfileLivePreviewMedia[];
  avatar: ProfileLivePreviewMedia | null;
  displayName: string;
  username: string;
  publicUserId?: string | null;
  bio?: string | null;
  tagline?: string | null;
  website?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  snapchat?: string | null;
  youtube?: string | null;
  tiktok?: string | null;
  x?: string | null;
  twitch?: string | null;
  accountLabel?: string;
  privateLabel?: string;
  businessName?: string | null;
  businessCategory?: string | null;
  businessDescription?: string | null;
  isOwner?: boolean;
  onEdit?: () => void;
  onChangePublicUserId?: () => void;
  onAvatarPress?: (media: ProfileLivePreviewMedia) => void;
  onMediaPress?: (media: ProfileLivePreviewMedia) => void;
  onSocialPress?: (url: string, label: string) => void;
  onWebsitePress?: () => void;
  renderCoverVideo?: (media: ProfileLivePreviewMedia, active: boolean, width: number) => React.ReactNode;
  identityActions?: React.ReactNode;
  statsFollowing?: number;
  statsFans?: number;
  postsCount?: number;
  videosCount?: number;
  selectedTab?: 'posts' | 'videos';
  onSelectTab?: (tab: 'posts' | 'videos') => void;
  postsContent?: React.ReactNode;
  videosContent?: React.ReactNode;
  latestPosts?: ProfileLivePreviewLatestPost[];
  onLatestPostPress?: (media: ProfileLivePreviewMedia) => void;
  onViewAllPosts?: () => void;
  onFooterLegalPress?: () => void;
  showPosts?: boolean;
  onPostsLayout?: (event: any) => void;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout?: (event: any) => void;
  children?: React.ReactNode;
};

const WIDTH = Dimensions.get('window').width;
const PAD = 14;
const GAP = 8;
const POST_WIDTH = (WIDTH - PAD * 2 - GAP * 3) / 4;
const COLORS = Theme.colors;

const SOCIALS = [
  { id: 'facebook', label: 'Facebook', icon: 'logo-facebook' as const },
  { id: 'instagram', label: 'Instagram', icon: 'logo-instagram' as const },
  { id: 'snapchat', label: 'Snapchat', icon: 'logo-snapchat' as const },
  { id: 'youtube', label: 'YouTube', icon: 'logo-youtube' as const },
  { id: 'tiktok', label: 'TikTok', icon: 'logo-tiktok' as const },
  { id: 'x', label: 'X', icon: 'logo-twitter' as const },
  { id: 'twitch', label: 'Twitch', icon: 'logo-twitch' as const },
  { id: 'website', label: 'Website', icon: 'globe-outline' as const },
] as const;

export const MEEiCreatorProfileLivePreview: React.FC<Props> = ({
  media, avatar, displayName, username, publicUserId, bio, tagline, website,
  facebook, instagram, snapchat, youtube, tiktok, x, twitch, accountLabel,
  privateLabel, businessName, businessCategory, businessDescription,
  isOwner = false, onEdit, onChangePublicUserId, onAvatarPress, onMediaPress,
  onSocialPress, onWebsitePress, renderCoverVideo, identityActions,
  statsFollowing = 0, statsFans = 0, postsCount = 0, videosCount = 0,
  selectedTab = 'posts', onSelectTab, postsContent, videosContent,
  latestPosts = [], onLatestPostPress, onViewAllPosts, onFooterLegalPress,
  showPosts = true, onPostsLayout, onScroll, onLayout, children,
}) => {
  const [activeCover, setActiveCover] = useState(0);
  const scrollRef = useRef<ScrollView | null>(null);
  const postsY = useRef(0);
  const covers = media.filter(Boolean).slice(0, 3);
  const socialValues: Record<string, string | null | undefined> = {
    facebook, instagram, snapchat, youtube, tiktok, x, twitch, website,
  };
  const socialLinks = useMemo(() => SOCIALS.map(item => {
    const raw = String(socialValues[item.id] || '').trim();
    const url = raw ? (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`) : '';
    return { ...item, url, enabled: !!raw };
  }), [facebook, instagram, snapchat, youtube, tiktok, x, twitch, website]);

  const handleCoverScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / WIDTH);
    setActiveCover(Math.max(0, Math.min(next, covers.length - 1)));
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={onLayout}
      >
        <View style={styles.hero}>
          {covers.length ? (
            <ScrollView
              horizontal
              pagingEnabled
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleCoverScroll}
              style={styles.coverPager}
            >
              {covers.map((item, index) => (
                <Pressable
                  key={item.storagePath || item.uri || String(index)}
                  style={styles.coverSlide}
                  onPress={() => onMediaPress?.(item)}
                  disabled={!!item.unavailable || !item.uri}
                >
                  {item.unavailable || !item.uri ? (
                    <View style={styles.coverFallback}><Ionicons name="image-outline" size={30} color={COLORS.creamMuted} /></View>
                  ) : item.type === 'video' ? (
                    renderCoverVideo?.(item, activeCover === index, WIDTH) ||
                    <View style={styles.coverFallback}><Ionicons name="play-circle-outline" size={36} color={COLORS.creamPrimary} /></View>
                  ) : (
                    <Image source={{ uri: item.uri }} style={styles.coverImage} resizeMode="cover" />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.coverFallback}><Ionicons name="image-outline" size={30} color={COLORS.creamMuted} /></View>
          )}
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(18,15,13,0.20)', 'rgba(18,15,13,0.48)', COLORS.canvasBase]}
            style={styles.coverGradient}
          />
          <View style={[styles.topBar, { paddingTop: Math.max((StatusBar.currentHeight || 0) + 8, 16) }]}>
            <View style={styles.brandMark}>
              <Text style={styles.brandText}>MEEi</Text>
              <Ionicons name="heart-outline" size={14} color="rgba(255,250,240,0.9)" />
            </View>
            {isOwner && (
              <Pressable onPress={onEdit} style={({ pressed }) => [styles.editPill, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Edit profile">
                <Ionicons name="create-outline" size={14} color={COLORS.creamPrimary} />
                <Text style={styles.editText}>Edit Profile</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.avatarAnchor}>
            <Pressable
              onPress={() => avatar && onAvatarPress?.(avatar)}
              disabled={!avatar || !!avatar.unavailable || !avatar.uri}
              style={styles.avatarOuter}
              accessibilityRole="button"
              accessibilityLabel="Profile photo"
            >
              {avatar && !avatar.unavailable && avatar.uri
                ? <Image source={{ uri: avatar.uri }} style={styles.avatarImage} />
                : <View style={styles.avatarFallback}><Ionicons name="person" size={34} color={COLORS.creamMuted} /></View>}
            </Pressable>
          </View>
        </View>

        <View style={styles.identity}>
          <Text numberOfLines={1} style={styles.name}>{displayName || 'MEEi User'}</Text>
          {!!publicUserId && (
            <View style={styles.publicIdRow}>
              <Text style={styles.publicId}>ID : {publicUserId}</Text>
              {isOwner && !!onChangePublicUserId && (
                <Pressable onPress={onChangePublicUserId} style={styles.changeId}><Text style={styles.changeIdText}>Change ID</Text></Pressable>
              )}
            </View>
          )}
          {!!username && <Text style={styles.username}>@{username.replace(/^@+/, '')}</Text>}
          {!!tagline && <Text style={styles.tagline}>{tagline.toUpperCase()}</Text>}
          {!!bio && <Text style={styles.bio}>{bio}</Text>}
          {!!privateLabel && <View style={styles.infoPill}><Ionicons name="lock-closed-outline" size={12} color={COLORS.goldMid} /><Text style={styles.infoText}>{privateLabel}</Text></View>}
          {!!accountLabel && <View style={styles.infoPill}><Ionicons name="briefcase-outline" size={12} color={COLORS.goldMid} /><Text style={styles.infoText}>{accountLabel}</Text></View>}
          {!!businessName && (
            <View style={styles.businessBlock}>
              <Text style={styles.businessName}>{businessName}</Text>
              {!!businessCategory && <Text style={styles.businessMeta}>{businessCategory}</Text>}
              {!!businessDescription && <Text style={styles.businessDescription}>{businessDescription}</Text>}
            </View>
          )}

          <View style={styles.socialRow}>
            {socialLinks.map(item => (
              <Pressable
                key={item.id}
                onPress={() => item.id === 'website' ? onWebsitePress?.() : onSocialPress?.(item.url, item.label)}
                disabled={!item.enabled}
                accessibilityRole="button"
                accessibilityLabel={`Open ${item.label} profile`}
                accessibilityState={{ disabled: !item.enabled }}
                style={({ pressed }) => [styles.socialButton, pressed && styles.pressed]}
              >
                <Ionicons name={item.icon} size={15} color={COLORS.creamPrimary} />
              </Pressable>
            ))}
          </View>
          {identityActions}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{statsFans.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Fans</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{statsFollowing.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
        </View>

        {showPosts && (
          <>
            <View style={styles.section}>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionTitle}>Featured Video</Text>
              </View>
              <View style={styles.featuredEmpty}>
                <View style={styles.featuredIcon}><Ionicons name="play" size={17} color={COLORS.creamPrimary} /></View>
                <View style={styles.featuredTextWrap}>
                  <Text style={styles.featuredEyebrow}>CREATOR SPOTLIGHT</Text>
                  <Text style={styles.featuredTitle}>No featured video yet</Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionTitle}>Latest Posts</Text>
                <Pressable
                  disabled={!latestPosts.length}
                  onPress={() => {
                    onSelectTab?.('posts');
                    onViewAllPosts?.();
                    scrollRef.current?.scrollTo({ y: postsY.current, animated: true });
                  }}
                  style={styles.viewAll}
                >
                  <Text style={styles.viewAllText}>View All</Text>
                  <Ionicons name="arrow-forward" size={13} color={COLORS.creamSecondary} />
                </Pressable>
              </View>
              {latestPosts.length ? (
                <View style={styles.postsGrid}>
                  {latestPosts.slice(0, 4).map(post => (
                    <Pressable key={post.id} onPress={() => onLatestPostPress?.(post.media)} style={styles.postCard}>
                      {post.media.type === 'image' && post.media.uri && !post.media.unavailable
                        ? <Image source={{ uri: post.media.uri }} style={styles.postImage} resizeMode="cover" />
                        : <View style={styles.postMediaFallback}><Ionicons name={post.media.type === 'video' ? 'play-circle-outline' : 'image-outline'} size={22} color={COLORS.creamPrimary} /></View>}
                      <View style={styles.postFooter}>
                        <Text numberOfLines={2} style={styles.postTitle}>{post.title?.trim() || (post.media.type === 'video' ? 'Video' : 'Photo')}</Text>
                        <View style={styles.miniArrow}><Ionicons name="arrow-forward" size={9} color={COLORS.creamPrimary} /></View>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyText}>No posts yet</Text>
              )}
            </View>

            <View
              onLayout={event => {
                postsY.current = event.nativeEvent.layout.y;
                onPostsLayout?.(event);
              }}
              style={styles.postsSection}
            >
              <View style={styles.postsHeadingRow}>
                <Text style={styles.sectionTitle}>Posts</Text>
                <Text style={styles.postsCount}>{(postsCount + videosCount).toLocaleString()}</Text>
              </View>
              <View style={styles.tabs}>
                <Pressable onPress={() => onSelectTab?.('posts')} style={[styles.tab, selectedTab === 'posts' && styles.tabActive]}>
                  <Text style={[styles.tabText, selectedTab === 'posts' && styles.tabTextActive]}>POSTS ({postsCount})</Text>
                </Pressable>
                <Pressable onPress={() => onSelectTab?.('videos')} style={[styles.tab, selectedTab === 'videos' && styles.tabActive]}>
                  <Text style={[styles.tabText, selectedTab === 'videos' && styles.tabTextActive]}>VIDEOS ({videosCount})</Text>
                </Pressable>
              </View>
              {selectedTab === 'posts' ? postsContent : videosContent}
            </View>
          </>
        )}

        {children}
        <View style={styles.footer}>
          <View style={styles.footerBrand}><Text style={styles.footerLogo}>MEEi</Text><Ionicons name="heart" size={11} color={COLORS.creamMuted} /></View>
          <Pressable onPress={onFooterLegalPress} disabled={!onFooterLegalPress} accessibilityRole="button">
            <Text style={styles.footerLinks}>Privacy  |  Terms</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.canvasBase },
  scrollContent: { flexGrow: 1, paddingBottom: 28 },
  hero: { height: 252, width: '100%', position: 'relative', overflow: 'hidden' },
  coverPager: { width: '100%', height: 226 },
  coverSlide: { width: WIDTH, height: 226, overflow: 'hidden' },
  coverImage: { width: '100%', height: 226 },
  coverFallback: { width: '100%', height: 226, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.cardSurface },
  coverGradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 230 },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  brandMark: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  brandText: { color: 'rgba(255,250,240,0.95)', fontSize: 22, fontWeight: '800', fontStyle: 'italic', letterSpacing: -0.5 },
  editPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(28,23,20,0.72)', borderWidth: 1, borderColor: 'rgba(255,248,238,0.14)' },
  editText: { color: COLORS.creamPrimary, fontSize: 11, fontWeight: '600' },
  avatarAnchor: { position: 'absolute', left: 0, right: 0, bottom: -44, alignItems: 'center', zIndex: 5 },
  avatarOuter: { width: 94, height: 94, borderRadius: 47, padding: 3, backgroundColor: COLORS.creamPrimary, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, elevation: 8 },
  avatarImage: { width: '100%', height: '100%', borderRadius: 47, backgroundColor: COLORS.cardSurface },
  avatarFallback: { flex: 1, borderRadius: 47, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.cardSurfaceElevated },
  identity: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 49 },
  name: { color: COLORS.creamPrimary, fontSize: 25, fontWeight: '800', letterSpacing: -0.35, textAlign: 'center' },
  publicIdRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  publicId: { color: COLORS.creamMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  changeId: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: COLORS.cardSurfaceElevated },
  changeIdText: { color: COLORS.goldLight, fontSize: 9, fontWeight: '700' },
  username: { color: COLORS.creamSecondary, fontSize: 11, marginTop: 3 },
  tagline: { color: COLORS.creamSecondary, fontSize: 9, fontWeight: '700', letterSpacing: 1.3, marginTop: 7, textAlign: 'center' },
  bio: { color: COLORS.creamMuted, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 9, maxWidth: 315 },
  infoPill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, backgroundColor: COLORS.cardSurface },
  infoText: { color: COLORS.creamSecondary, fontSize: 10, fontWeight: '600' },
  businessBlock: { marginTop: 9, alignItems: 'center', gap: 3 },
  businessName: { color: COLORS.creamPrimary, fontSize: 12, fontWeight: '700' },
  businessMeta: { color: COLORS.creamMuted, fontSize: 10 },
  businessDescription: { color: COLORS.creamSecondary, fontSize: 10, lineHeight: 15, textAlign: 'center' },
  socialRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 13, marginBottom: 7 },
  socialButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.cardSurface, borderWidth: 1, borderColor: COLORS.hairline, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.96 }] },
  statsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginHorizontal: PAD, marginTop: 14, paddingVertical: 13, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.hairline },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: COLORS.creamPrimary, fontSize: 17, fontWeight: '800' },
  statLabel: { color: COLORS.creamMuted, fontSize: 9, fontWeight: '700', letterSpacing: 0.7, marginTop: 3, textTransform: 'uppercase' },
  statDivider: { width: 1, height: 27, backgroundColor: COLORS.hairline },
  section: { paddingHorizontal: PAD, marginTop: 17 },
  sectionHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 },
  sectionTitle: { color: COLORS.creamPrimary, fontSize: 15, fontWeight: '800' },
  featuredEmpty: { minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, backgroundColor: COLORS.cardSurface, borderWidth: 1, borderColor: COLORS.hairline, borderRadius: 15 },
  featuredIcon: { width: 48, height: 58, borderRadius: 10, backgroundColor: COLORS.cardSurfaceElevated, alignItems: 'center', justifyContent: 'center' },
  featuredTextWrap: { flex: 1, gap: 5 },
  featuredEyebrow: { color: COLORS.goldMid, fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  featuredTitle: { color: COLORS.creamSecondary, fontSize: 11, fontWeight: '600' },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { color: COLORS.creamSecondary, fontSize: 10, fontWeight: '600' },
  postsGrid: { flexDirection: 'row', gap: GAP },
  postCard: { width: POST_WIDTH, overflow: 'hidden', borderRadius: 9, backgroundColor: COLORS.cardSurface, borderWidth: 1, borderColor: COLORS.hairline },
  postImage: { width: '100%', height: 66 },
  postMediaFallback: { height: 66, backgroundColor: COLORS.cardSurfaceElevated, alignItems: 'center', justifyContent: 'center' },
  postFooter: { minHeight: 42, padding: 5, justifyContent: 'space-between' },
  postTitle: { color: COLORS.creamPrimary, fontSize: 8, fontWeight: '700', lineHeight: 11 },
  miniArrow: { alignSelf: 'flex-end', width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.cardSurfaceElevated, alignItems: 'center', justifyContent: 'center', marginTop: 3 },
  emptyText: { color: COLORS.creamMuted, fontSize: 11, paddingVertical: 8 },
  postsSection: { paddingHorizontal: PAD, paddingTop: 19 },
  postsHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
  postsCount: { color: COLORS.goldMid, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: COLORS.hairline, marginBottom: 12 },
  tab: { flex: 1, height: 39, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: COLORS.goldMid },
  tabText: { color: COLORS.creamMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  tabTextActive: { color: COLORS.goldLight },
  footer: { marginTop: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.hairline, alignItems: 'center', gap: 5 },
  footerBrand: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footerLogo: { color: COLORS.creamSecondary, fontSize: 12, fontWeight: '700' },
  footerLinks: { color: COLORS.creamMuted, fontSize: 10 },
});
