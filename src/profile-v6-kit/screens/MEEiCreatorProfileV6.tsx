import React, { useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Alert,
  StyleSheet,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { SocialLinksRow } from '../components/SocialLinksRow';
import { SocialLinkItem } from '../types/creatorProfile';
import { INITIAL_CREATOR_PROFILE } from '../original/data/demoCreatorProfile';
import { GoldenShineSubButton } from '../components/GoldenShineSubButton';

export type ProfileV6Media = {
  uri: string;
  type: 'image' | 'video';
  storagePath?: string;
  unavailable?: boolean;
  name?: string;
};

export type ProfileV6LatestPost = {
  id: string;
  title?: string | null;
  media: ProfileV6Media;
};

type Props = {
  media: ProfileV6Media[];
  avatar: ProfileV6Media | null;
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
  onAvatarPress?: (media: ProfileV6Media) => void;
  onMediaPress?: (media: ProfileV6Media) => void;
  onSocialPress?: (url: string, label: string) => void;
  onWebsitePress?: () => void;
  renderCoverVideo?: (
    media: ProfileV6Media,
    active: boolean,
    width: number,
  ) => React.ReactNode;
  identityActions?: React.ReactNode;
  statsFollowing?: number;
  statsFans?: number;
  postsCount?: number;
  videosCount?: number;
  selectedTab?: 'posts' | 'videos';
  onSelectTab?: (tab: 'posts' | 'videos') => void;
  postsContent?: React.ReactNode;
  videosContent?: React.ReactNode;
  latestPosts?: ProfileV6LatestPost[];
  onLatestPostPress?: (media: ProfileV6Media) => void;
  onViewAllPosts?: () => void;
  onFooterLegalPress?: () => void;
  showPosts?: boolean;
  onPostsLayout?: (event: any) => void;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout?: (event: any) => void;
  children?: React.ReactNode;
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HORIZONTAL_PAD = 16;
const GRID_GAP = 10;
const TWO_COL_CARD_W = (SCREEN_WIDTH - HORIZONTAL_PAD * 2 - GRID_GAP) / 2;
const FOUR_COL_CARD_W = (SCREEN_WIDTH - HORIZONTAL_PAD * 2 - GRID_GAP * 3) / 4;

export const MEEiCreatorProfileV6: React.FC<Props> = ({
  media,
  avatar,
  displayName,
  username,
  publicUserId,
  bio,
  tagline,
  website,
  facebook,
  instagram,
  snapchat,
  youtube,
  tiktok,
  x,
  twitch,
  accountLabel,
  privateLabel,
  businessName,
  businessCategory,
  businessDescription,
  isOwner = false,
  onEdit,
  onChangePublicUserId,
  onAvatarPress,
  onMediaPress,
  onSocialPress,
  onWebsitePress,
  renderCoverVideo,
  identityActions,
  statsFollowing = 0,
  statsFans = 0,
  postsCount = 0,
  videosCount = 0,
  selectedTab = 'posts',
  onSelectTab,
  postsContent,
  videosContent,
  latestPosts = [],
  onLatestPostPress,
  onViewAllPosts,
  onFooterLegalPress,
  showPosts = true,
  onPostsLayout,
  onScroll,
  onLayout,
  children,
}) => {
  const [activeCoverIndex, setActiveCoverIndex] = useState(0);
  const [bagIds, setBagIds] = useState<string[]>([]);
  const kitProfile = INITIAL_CREATOR_PROFILE;
  const scrollRef = useRef<ScrollView | null>(null);
  const postsSectionY = useRef(0);
  const safeMedia = media.filter(Boolean).slice(0, 3);
  const links = useMemo<SocialLinkItem[]>(() => {
    const fields = [
      { id: 'facebook', label: 'Facebook', value: facebook, iconName: 'logo-facebook' },
      { id: 'instagram', label: 'Instagram', value: instagram, iconName: 'logo-instagram' },
      { id: 'snapchat', label: 'Snapchat', value: snapchat, iconName: 'logo-snapchat' },
      { id: 'youtube', label: 'YouTube', value: youtube, iconName: 'logo-youtube' },
      { id: 'tiktok', label: 'TikTok', value: tiktok, iconName: 'logo-tiktok' },
      { id: 'x', label: 'X', value: x, iconName: 'logo-twitter' },
      { id: 'twitch', label: 'Twitch', value: twitch, iconName: 'logo-twitch' },
    ] as const;
    const social: SocialLinkItem[] = fields.map(item => {
      const raw = typeof item.value === 'string' ? item.value.trim() : '';
      return {
        id: item.id as SocialLinkItem['id'],
        label: item.label,
        handle: '',
        url: raw ? (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`) : '',
        iconName: item.iconName as SocialLinkItem['iconName'],
        enabled: !!raw,
      };
    });
    const site = typeof website === 'string' ? website.trim() : '';
    social.push({
      id: 'website',
      label: 'Website',
      handle: '',
      url: site ? (/^[a-z][a-z0-9+.-]*:\/\//i.test(site) ? site : `https://${site}`) : '',
      iconName: 'globe-outline',
      enabled: !!site,
    });
    return social;
  }, [facebook, instagram, snapchat, youtube, tiktok, x, twitch, website]);

  const onCoverScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setActiveCoverIndex(Math.max(0, Math.min(next, safeMedia.length - 1)));
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: 32 },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={onLayout}
      >
        <View style={styles.heroSection}>
          {safeMedia.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onCoverScroll}
              style={styles.coverPager}
            >
              {safeMedia.map((item, index) => (
                <Pressable
                  key={item.storagePath || item.uri}
                  onPress={() => onMediaPress?.(item)}
                  disabled={!!item.unavailable || !item.uri}
                  style={styles.coverSlide}
                >
                  {item.unavailable || !item.uri
                    ? <View style={styles.coverFallback}><Ionicons name='alert-circle-outline' size={30} color={EspressoGoldTheme.colors.creamMuted} /></View>
                    : item.type === 'video'
                    ? renderCoverVideo?.(item, activeCoverIndex === index, SCREEN_WIDTH) || (
                      <View style={styles.coverFallback}>
                        <Ionicons name="play-circle-outline" size={34} color={EspressoGoldTheme.colors.creamPrimary} />
                      </View>
                    )
                    : <Image source={{ uri: item.uri }} style={styles.coverImage} resizeMode="cover" />}
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.coverEmpty}>
              <Ionicons name="image-outline" size={30} color={EspressoGoldTheme.colors.creamMuted} />
            </View>
          )}

          <LinearGradient
            pointerEvents="none"
            colors={[
              'rgba(23,19,17,0.12)',
              'rgba(23,19,17,0.45)',
              EspressoGoldTheme.colors.canvasBase,
            ]}
            style={styles.coverGradient}
          />

          <View style={[styles.heroTopBar, { paddingTop: Math.max((StatusBar.currentHeight || 0) + 8, 16) }]}>
            <View style={styles.scriptBlock}>
              <Text style={styles.scriptText}>MEEi</Text>
              <Ionicons name="heart-outline" size={15} color="rgba(255,250,240,0.88)" style={styles.scriptHeart} />
            </View>
            {isOwner && (
              <Pressable
                onPress={onEdit}
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                style={({ pressed }) => [styles.editPill, pressed && styles.pressedOpacity]}
              >
                <Ionicons name="create-outline" size={13} color={EspressoGoldTheme.colors.creamPrimary} />
                <Text style={styles.editPillText}>Edit Profile</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.avatarAnchor}>
            <Pressable
              onPress={() => avatar && onAvatarPress?.(avatar)}
              disabled={!avatar || avatar.unavailable}
              accessibilityRole="button"
              accessibilityLabel="Profile photo"
              style={styles.avatarRing}
            >
              {avatar && !avatar.unavailable && avatar.uri
                ? <Image source={{ uri: avatar.uri }} style={styles.avatarImage} />
                : <View style={styles.avatarEmpty}><Ionicons name="person" size={30} color={EspressoGoldTheme.colors.creamMuted} /></View>}
            </Pressable>
          </View>
        </View>

        <View style={styles.identityBlock}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.creatorName}>{displayName}</Text>
            <GoldenShineSubButton tier="FREE" onPress={() => Alert.alert('Golden Shine Membership', 'Subscription plans and eligibility are managed by MEEi Admin.')} />
          </View>

          {!!publicUserId && (
            <View style={styles.publicIdRow}>
              <Text style={styles.publicIdText}>ID : {publicUserId}</Text>
              {isOwner && onChangePublicUserId && (
                <Pressable onPress={onChangePublicUserId} style={styles.changeIdPill}>
                  <Text style={styles.changeIdText}>Change ID</Text>
                </Pressable>
              )}
            </View>
          )}

          {!!username && <Text style={styles.taglineText}>@{username.replace(/^@+/, '')}</Text>}
          {!!tagline && <Text style={styles.taglineText}>{tagline}</Text>}
          {!!bio && <Text style={styles.bioText}>{bio}</Text>}

          {!!privateLabel && (
            <View style={styles.infoTag}>
              <Ionicons name="lock-closed-outline" size={13} color={EspressoGoldTheme.colors.goldMid} />
              <Text style={styles.infoTagText}>{privateLabel}</Text>
            </View>
          )}
          {!!accountLabel && (
            <View style={styles.infoTag}>
              <Ionicons name="briefcase-outline" size={13} color={EspressoGoldTheme.colors.goldMid} />
              <Text style={styles.infoTagText}>{accountLabel}</Text>
            </View>
          )}
          {!!businessName && (
            <View style={styles.businessInfo}>
              <Text style={styles.businessName}>{businessName}</Text>
              {!!businessCategory && <Text style={styles.businessMeta}>{businessCategory}</Text>}
              {!!businessDescription && <Text style={styles.businessDescription}>{businessDescription}</Text>}
            </View>
          )}

          {links.length > 0 && (
            <SocialLinksRow
              links={links}
              onSelectLink={item => {
                if (item.id === 'website') onWebsitePress?.();
                else onSocialPress?.(item.url, item.label);
              }}
            />
          )}
          {identityActions}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{statsFans.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Fans</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{statsFollowing.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
        </View>

        {showPosts && (
          <>
            <View style={styles.sectionPad}>
              <View style={styles.twoColGrid}>
                {kitProfile.highlights.map(card => (
                  <Pressable key={card.id} onPress={() => Alert.alert(card.title, card.subtitle)} style={[styles.highlightCard, { width: TWO_COL_CARD_W }]}>
                    <Image source={{ uri: card.imageUri }} style={styles.highlightBg} resizeMode="cover" />
                    <LinearGradient colors={['rgba(18,14,12,0.12)', 'rgba(18,14,12,0.84)']} style={styles.cardScrim} />
                    <View style={styles.highlightBadge}><Ionicons name={card.badgeIcon as any} size={13} color={EspressoGoldTheme.colors.creamPrimary} /></View>
                    <Text numberOfLines={1} style={styles.highlightTitle}>{card.title}</Text>
                    <Text numberOfLines={1} style={styles.highlightSub}>{card.subtitle}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.sectionPad}>
              <View style={styles.featuredCard}>
                <Pressable onPress={() => Alert.alert('Featured Video', kitProfile.featuredVideo.videoUrl)} style={styles.featuredThumbWrap}>
                  <Image source={{ uri: kitProfile.featuredVideo.thumbnailUri }} style={styles.featuredThumb} resizeMode="cover" />
                  <View style={styles.playCircle}><Ionicons name="play" size={18} color={EspressoGoldTheme.colors.creamPrimary} /></View>
                  <View style={styles.durationChip}><Text style={styles.durationChipText}>{kitProfile.featuredVideo.durationLabel}</Text></View>
                </Pressable>
                <View style={styles.featuredBody}>
                  <Text style={styles.featuredTag}>{kitProfile.featuredVideo.tag}</Text>
                  <Text numberOfLines={2} style={styles.featuredTitle}>{kitProfile.featuredVideo.title}</Text>
                  <Text numberOfLines={3} style={styles.featuredDesc}>{kitProfile.featuredVideo.description}</Text>
                </View>
              </View>
            </View>
          </>
        )}

        {showPosts && (
          <View style={styles.sectionPad}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeading}>Latest Posts</Text>
              {latestPosts.length > 0 && (
                <Pressable onPress={() => {
                onSelectTab?.('posts');
                onViewAllPosts?.();
                scrollRef.current?.scrollTo({ y: postsSectionY.current, animated: true });
              }} style={styles.viewAllRow}>
                  <Text style={styles.viewAllText}>View All</Text>
                  <Ionicons name="arrow-forward" size={13} color={EspressoGoldTheme.colors.creamSecondary} />
                </Pressable>
              )}
            </View>
            {latestPosts.length > 0 ? (
              <View style={styles.fourColRow}>
                {latestPosts.slice(0, 4).map(post => (
                  <Pressable key={post.id} onPress={() => onLatestPostPress?.(post.media)} style={[styles.postCard, { width: FOUR_COL_CARD_W }]}>
                    {post.media.unavailable || !post.media.uri
                      ? <View style={styles.postMediaFallback}><Ionicons name="image-outline" size={18} color={EspressoGoldTheme.colors.creamMuted} /></View>
                      : post.media.type === 'image'
                        ? <Image source={{ uri: post.media.uri }} style={styles.postImg} resizeMode="cover" />
                        : <View style={styles.postMediaFallback}><Ionicons name="play-circle-outline" size={24} color={EspressoGoldTheme.colors.creamPrimary} /></View>}
                    <View style={styles.postFooter}>
                      <Text numberOfLines={2} style={styles.postTitle}>{post.title?.trim() || (post.media.type === 'video' ? 'Video' : 'Photo')}</Text>
                      <View style={styles.miniArrow}><Ionicons name="arrow-forward" size={10} color={EspressoGoldTheme.colors.creamPrimary} /></View>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={styles.fourColRow}>
                {kitProfile.latestPosts.map(post => (
                  <Pressable key={post.id} onPress={() => Alert.alert(post.title, post.category + ' · ' + post.readTime)} style={[styles.postCard, { width: FOUR_COL_CARD_W }]}>
                    <Image source={{ uri: post.imageUri }} style={styles.postImg} resizeMode="cover" />
                    <View style={styles.postFooter}><Text numberOfLines={2} style={styles.postTitle}>{post.title}</Text><View style={styles.miniArrow}><Ionicons name="arrow-forward" size={10} color={EspressoGoldTheme.colors.creamPrimary} /></View></View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}

        {showPosts && (
          <View style={styles.sectionPad}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeading}>Shop My Favorites{bagIds.length > 0 ? ' (' + bagIds.length + ')' : ''}</Text>
              <Pressable onPress={() => Alert.alert('Shop Favorites', 'Opening creator storefront.')} style={styles.viewAllRow}><Text style={styles.viewAllText}>View Shop</Text><Ionicons name="arrow-forward" size={13} color={EspressoGoldTheme.colors.creamSecondary} /></Pressable>
            </View>
            <View style={styles.fourColRow}>
              {kitProfile.favoriteItems.map(item => {
                const inBag = bagIds.includes(item.id);
                return <View key={item.id} style={[styles.shopCard, { width: FOUR_COL_CARD_W }]}>
                  <Image source={{ uri: item.imageUri }} style={styles.shopImg} resizeMode="cover" />
                  <View style={styles.shopFooter}>
                    <View style={styles.shopMeta}><Text numberOfLines={1} style={styles.shopName}>{item.name}</Text><Text style={styles.shopPrice}>{item.currencySymbol}{item.price.toFixed(2)}</Text></View>
                    <Pressable onPress={() => setBagIds(prev => inBag ? prev.filter(id => id !== item.id) : [...prev, item.id])} style={[styles.cartBtn, inBag && styles.cartBtnActive]}><Ionicons name={inBag ? 'checkmark' : 'cart-outline'} size={11} color={inBag ? '#1A1208' : EspressoGoldTheme.colors.creamPrimary} /></Pressable>
                  </View>
                </View>;
              })}
            </View>
          </View>
        )}

        {showPosts && (
          <View onLayout={event => {
            postsSectionY.current = event.nativeEvent.layout.y;
            onPostsLayout?.(event);
          }} style={styles.postsSection}>
            <View style={styles.postsHeadingRow}>
              <Text style={styles.postsHeading}>Posts</Text>
              <Text style={styles.postsCount}>{(postsCount + videosCount).toLocaleString()}</Text>
            </View>
            <View style={styles.postsTabs}>
              <Pressable onPress={() => onSelectTab?.('posts')} style={[styles.postsTab, selectedTab === 'posts' && styles.postsTabActive]}>
                <Text style={[styles.postsTabText, selectedTab === 'posts' && styles.postsTabTextActive]}>POSTS ({postsCount})</Text>
              </Pressable>
              <Pressable onPress={() => onSelectTab?.('videos')} style={[styles.postsTab, selectedTab === 'videos' && styles.postsTabActive]}>
                <Text style={[styles.postsTabText, selectedTab === 'videos' && styles.postsTabTextActive]}>VIDEOS ({videosCount})</Text>
              </Pressable>
            </View>
            {selectedTab === 'posts' ? postsContent : videosContent}
          </View>
        )}

        {children}

        <View style={styles.footerBlock}>
          <View style={styles.footerBrandRow}>
            <Text style={styles.footerBrandText}>MEEi</Text>
            <Ionicons name="heart" size={12} color={EspressoGoldTheme.colors.creamMuted} />
          </View>
          <Pressable onPress={onFooterLegalPress} disabled={!onFooterLegalPress} accessibilityRole="button" accessibilityLabel="Privacy and terms">
            <Text style={styles.footerLinksText}>Privacy   |   Terms</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: EspressoGoldTheme.colors.canvasBase },
  scrollContainer: { flexGrow: 1 },
  heroSection: { width: '100%', height: 252, position: 'relative', overflow: 'hidden' },
  coverPager: { width: '100%', height: 220 },
  coverSlide: { width: SCREEN_WIDTH, height: 220, overflow: 'hidden' },
  coverImage: { width: '100%', height: 220 },
  coverFallback: {
    width: SCREEN_WIDTH, height: 220, alignItems: 'center', justifyContent: 'center',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  coverEmpty: {
    width: '100%', height: 220, alignItems: 'center', justifyContent: 'center',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  coverGradient: { position: 'absolute', left: 0, right: 0, top: 0, height: 222 },
  heroTopBar: {
    position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: HORIZONTAL_PAD,
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
  },
  scriptBlock: { marginTop: 4 },
  scriptText: { fontStyle: 'italic', fontWeight: '600', fontSize: 20, lineHeight: 22, color: 'rgba(255, 250, 240, 0.92)' },
  scriptHeart: { marginTop: 2, marginLeft: 18 },
  footerBlock: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: EspressoGoldTheme.colors.hairline, alignItems: 'center', gap: 4 },
  footerBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  footerBrandText: { fontSize: 12, fontWeight: '600', color: EspressoGoldTheme.colors.creamSecondary },
  footerLinksText: { fontSize: 10, color: EspressoGoldTheme.colors.creamMuted },
  editPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6,
    borderRadius: EspressoGoldTheme.radii.pill, backgroundColor: EspressoGoldTheme.colors.glassPill,
    borderWidth: 1, borderColor: EspressoGoldTheme.colors.glassPillBorder,
  },
  editPillText: { fontSize: 11, fontWeight: '600', color: EspressoGoldTheme.colors.creamPrimary },
  pressedOpacity: { opacity: 0.85 },
  avatarAnchor: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  avatarRing: {
    width: 78, height: 78, borderRadius: 39, padding: 2.5,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%', borderRadius: 37 },
  avatarEmpty: {
    width: '100%', height: '100%', borderRadius: 37, alignItems: 'center',
    justifyContent: 'center', backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  identityBlock: { alignItems: 'center', paddingHorizontal: 20, marginTop: 10 },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly',
    marginHorizontal: HORIZONTAL_PAD, marginTop: 18, paddingVertical: 13,
    borderRadius: EspressoGoldTheme.radii.card, backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1, borderColor: EspressoGoldTheme.colors.hairline,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { fontSize: 16, fontWeight: '800', color: EspressoGoldTheme.colors.goldLight },
  statLabel: { fontSize: 9.5, fontWeight: '600', letterSpacing: 0.8, color: EspressoGoldTheme.colors.creamMuted },
  statDivider: { width: 1, height: 27, backgroundColor: EspressoGoldTheme.colors.hairline },
  sectionPad: { paddingHorizontal: HORIZONTAL_PAD, marginBottom: 16 },
  twoColGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
  highlightEmptyCard: {
    height: 112, borderRadius: EspressoGoldTheme.radii.card, overflow: 'hidden',
    backgroundColor: EspressoGoldTheme.colors.cardSurface, justifyContent: 'center',
    alignItems: 'center', gap: 7, borderWidth: 1, borderColor: EspressoGoldTheme.colors.hairline,
  },
  highlightEmptyText: { fontSize: 10, fontWeight: '600', color: EspressoGoldTheme.colors.creamMuted },
  featuredCard: {
    flexDirection: 'row', backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: EspressoGoldTheme.radii.card, borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline, overflow: 'hidden',
  },
  featuredEmptyThumb: {
    width: '46%', minHeight: 132, alignItems: 'center', justifyContent: 'center',
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
  },
  featuredBody: { flex: 1, padding: 12, justifyContent: 'center' },
  featuredTag: { fontSize: 8.5, fontWeight: '700', letterSpacing: 1.1, color: EspressoGoldTheme.colors.goldLight },
  featuredTitle: { marginTop: 3, fontSize: 15, fontWeight: '700', color: EspressoGoldTheme.colors.creamPrimary },
  featuredDesc: { marginTop: 5, fontSize: 10.5, lineHeight: 14.5, color: EspressoGoldTheme.colors.creamSecondary },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionHeading: { fontSize: 14, fontWeight: '700', color: EspressoGoldTheme.colors.creamPrimary },
  viewAllRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  viewAllText: { fontSize: 11, color: EspressoGoldTheme.colors.creamSecondary },
  fourColRow: { flexDirection: 'row', gap: GRID_GAP },
  postCard: { width: FOUR_COL_CARD_W, borderRadius: 12, overflow: 'hidden', backgroundColor: EspressoGoldTheme.colors.cardSurface, borderWidth: 1, borderColor: EspressoGoldTheme.colors.hairline },
  postImg: { width: '100%', height: 68 },
  postMediaFallback: { width: '100%', height: 68, alignItems: 'center', justifyContent: 'center', backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated },
  postFooter: { padding: 6, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 4 },
  postTitle: { flex: 1, fontSize: 8.5, lineHeight: 11, fontWeight: '600', color: EspressoGoldTheme.colors.creamPrimary },
  emptySectionText: { fontSize: 11, color: EspressoGoldTheme.colors.creamMuted, paddingVertical: 14, textAlign: 'center' },
  miniArrow: { width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  postsSection: { marginTop: 20, paddingHorizontal: HORIZONTAL_PAD, marginBottom: 16 },
  postsHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  postsHeading: { fontSize: 14, fontWeight: '700', color: EspressoGoldTheme.colors.creamPrimary },
  postsCount: { fontSize: 11, fontWeight: '700', color: EspressoGoldTheme.colors.creamMuted },
  postsTabs: { flexDirection: 'row', alignItems: 'center', gap: 22, borderBottomWidth: 1, borderBottomColor: EspressoGoldTheme.colors.hairline, marginBottom: 12 },
  postsTab: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  postsTabActive: { borderBottomColor: EspressoGoldTheme.colors.goldMid },
  postsTabText: { color: EspressoGoldTheme.colors.creamMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  postsTabTextActive: { color: EspressoGoldTheme.colors.goldLight },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' },
  creatorName: {
    fontSize: 22, fontWeight: '700', color: EspressoGoldTheme.colors.creamPrimary, letterSpacing: 0.2,
  },
  publicIdRow: { marginTop: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  publicIdText: { fontSize: 13, fontWeight: '800', color: EspressoGoldTheme.colors.goldLight, letterSpacing: 0.35 },
  changeIdPill: {
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  changeIdText: { color: EspressoGoldTheme.colors.goldLight, fontSize: 11, fontWeight: '800' },
  taglineText: {
    marginTop: 5, fontSize: 9.5, fontWeight: '600', letterSpacing: 1.5,
    color: EspressoGoldTheme.colors.creamMuted, textAlign: 'center',
  },
  bioText: {
    marginTop: 8, fontSize: 12, lineHeight: 17, color: EspressoGoldTheme.colors.creamSecondary,
    textAlign: 'center', maxWidth: 320,
  },
  infoTag: {
    flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7, paddingHorizontal: 9,
    paddingVertical: 5, borderRadius: 999, backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  infoTagText: { fontSize: 10, fontWeight: '600', color: EspressoGoldTheme.colors.creamSecondary },
  businessInfo: { marginTop: 8, alignItems: 'center', gap: 3 },
  businessName: { fontSize: 13, fontWeight: '700', color: EspressoGoldTheme.colors.creamPrimary },
  businessMeta: { fontSize: 10, color: EspressoGoldTheme.colors.creamMuted },
  businessDescription: { fontSize: 11, lineHeight: 15, color: EspressoGoldTheme.colors.creamSecondary, textAlign: 'center' },
});
