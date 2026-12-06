import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ProfileMedia = {
  id: string;
  uri: string;
  type: 'photo' | 'video';
};

type ProfilePost = {
  id: string;
  image: string;
  type: 'post' | 'reel';
  caption?: string;
};

type ProfileVideo = {
  id: string;
  thumbnail: string;
  title: string;
  duration: string;
};

type UserProfileScreenProps = {
  name?: string;
  userId?: string;
  bio?: string;
  website?: string;
  facebook?: string;
  instagram?: string;
  snapchat?: string;
  youtube?: string;
  tiktok?: string;
  x?: string;
  media?: ProfileMedia[];
  posts?: ProfilePost[];
  videos?: ProfileVideo[];
  fans?: number;
  following?: number;
  beans?: number;
  diamonds?: number;
  isFollowing?: boolean;
  showSubscription?: boolean;
  onFollow?: () => void;
  onMessage?: () => void;
  onSubscribe?: () => void;
};

const BLUE = '#1D4ED8';
const DARK_BLUE = '#1E40AF';
const WHITE = '#FFFFFF';
const LIGHT_BG = '#F8FAFC';
const TEXT = '#0F172A';
const MUTED = '#64748B';
const BORDER = '#E2E8F0';

const formatCount = (value: number = 0) => {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
};

const UserProfileScreen: React.FC<UserProfileScreenProps> = ({
  name = '',
  userId = '',
  bio = '',
  website = '',
  facebook = '',
  instagram = '',
  snapchat = '',
  youtube = '',
  tiktok = '',
  x = '',
  media = [],
  posts = [],
  videos = [],
  fans = 0,
  following = 0,
  beans = 0,
  diamonds = 0,
  isFollowing = false,
  showSubscription = false,
  onFollow,
  onMessage,
  onSubscribe,
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<'POSTS' | 'VIDEOS'>('POSTS');
  const [followingState, setFollowingState] = useState(isFollowing);

  useEffect(() => {
    setFollowingState(isFollowing);
  }, [isFollowing]);

  const handleFollow = () => {
    setFollowingState((previous) => !previous);
    onFollow?.();
  };

  const postItemWidth = Math.floor((screenWidth - 4) / 3);

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar backgroundColor={WHITE} barStyle="dark-content" />

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Top media carousel */}
        {media.length > 0 ? (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
          >
            {media.slice(0, 3).map((item) => (
              <View
                key={item.id}
                style={[
                  styles.mediaItem,
                  { width: screenWidth, height: screenWidth * 0.85 },
                ]}
              >
                <Image
                  source={{ uri: item.uri }}
                  style={styles.mediaImage}
                  resizeMode="cover"
                />
              </View>
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.emptyMedia, { height: screenWidth * 0.85 }]} />
        )}

        {/* Profile information */}
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>{name}</Text>
          {userId ? <Text style={styles.userId}>ID : {userId}</Text> : null}

          <View style={styles.actionRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.followButton,
                followingState && styles.followingButton,
              ]}
              onPress={handleFollow}
            >
              <Text
                style={[
                  styles.followButtonText,
                  followingState && styles.followingButtonText,
                ]}
              >
                {followingState ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.messageButton}
              onPress={onMessage}
            >
              <Text style={styles.messageButtonText}>Message</Text>
            </TouchableOpacity>

            {showSubscription && (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.subscribeButton}
                onPress={onSubscribe}
              >
                <Text style={styles.subscribeButtonText}>Subscribe</Text>
              </TouchableOpacity>
            )}
          </View>

          {!!bio && <Text style={styles.bio}>{bio}</Text>}
          {!!website && <Text style={styles.website}>{website}</Text>}

          {(facebook || instagram || snapchat || youtube || tiktok || x) && (
            <View style={styles.socialRow}>
              {!!facebook && <Text style={styles.socialText}>Facebook</Text>}
              {!!instagram && <Text style={styles.socialText}>Instagram</Text>}
              {!!snapchat && <Text style={styles.socialText}>Snapchat</Text>}
              {!!youtube && <Text style={styles.socialText}>YouTube</Text>}
              {!!tiktok && <Text style={styles.socialText}>TikTok</Text>}
              {!!x && <Text style={styles.socialText}>X</Text>}
            </View>
          )}
        </View>

        {/* Profile statistics */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(fans)}</Text>
            <Text style={styles.statLabel}>Fans</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(following)}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(beans)}</Text>
            <Text style={styles.statLabel}>Beans</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{formatCount(diamonds)}</Text>
            <Text style={styles.statLabel}>Diamonds</Text>
          </View>
        </View>

        {/* Posts and Videos tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'POSTS' && styles.activeTab]}
            onPress={() => setActiveTab('POSTS')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'POSTS' && styles.activeTabText,
              ]}
            >
              POSTS
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'VIDEOS' && styles.activeTab]}
            onPress={() => setActiveTab('VIDEOS')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'VIDEOS' && styles.activeTabText,
              ]}
            >
              VIDEOS
            </Text>
          </TouchableOpacity>
        </View>

        {/* Posts tab: regular Views instead of nested FlatList */}
        {activeTab === 'POSTS' && (
          <View style={styles.contentContainer}>
            {posts.length > 0 ? (
              <View style={styles.postsGrid}>
                {posts.map((item) => (
                  <View
                    key={item.id}
                    style={[styles.postItem, { width: postItemWidth }]}
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={styles.postImage}
                      resizeMode="cover"
                    />
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyContent}>
                <Text style={styles.emptyTitle}>No Posts Yet</Text>
                <Text style={styles.emptySubtitle}>
                  Posts and Reels will appear here.
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Videos tab */}
        {activeTab === 'VIDEOS' && (
          <View style={styles.videoListContainer}>
            {videos.length > 0 ? (
              videos.map((video) => (
                <View key={video.id} style={styles.videoItem}>
                  <Image
                    source={{ uri: video.thumbnail }}
                    style={styles.videoThumbnail}
                    resizeMode="cover"
                  />
                  <View style={styles.videoDetails}>
                    <Text style={styles.videoTitle} numberOfLines={2}>
                      {video.title}
                    </Text>
                    <Text style={styles.videoDuration}>{video.duration}</Text>
                  </View>
                </View>
              ))
            ) : (
              <View style={styles.emptyContent}>
                <Text style={styles.emptyTitle}>No Videos Yet</Text>
                <Text style={styles.emptySubtitle}>
                  Uploaded videos will appear here.
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: WHITE,
  },
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },
  mediaItem: {
    backgroundColor: LIGHT_BG,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  emptyMedia: {
    width: '100%',
    backgroundColor: LIGHT_BG,
  },
  profileInfo: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 22,
  },
  profileName: {
    fontSize: 24,
    fontWeight: '800',
    color: TEXT,
    textAlign: 'center',
  },
  userId: {
    marginTop: 5,
    fontSize: 14,
    fontWeight: '700',
    color: BLUE,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: 18,
    gap: 9,
  },
  followButton: {
    minWidth: 105,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: BLUE,
  },
  followButtonText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: '700',
  },
  followingButton: {
    backgroundColor: LIGHT_BG,
    borderWidth: 1,
    borderColor: BLUE,
  },
  followingButtonText: {
    color: BLUE,
  },
  messageButton: {
    minWidth: 105,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: BLUE,
  },
  messageButtonText: {
    color: BLUE,
    fontSize: 14,
    fontWeight: '700',
  },
  subscribeButton: {
    minWidth: 105,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: DARK_BLUE,
  },
  subscribeButtonText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: '700',
  },
  bio: {
    marginTop: 18,
    fontSize: 14,
    lineHeight: 21,
    color: TEXT,
    textAlign: 'center',
  },
  website: {
    marginTop: 10,
    color: BLUE,
    fontSize: 14,
    fontWeight: '600',
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginTop: 14,
  },
  socialText: {
    color: BLUE,
    fontSize: 13,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 18,
    marginHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 17,
    fontWeight: '800',
    color: TEXT,
  },
  statLabel: {
    marginTop: 5,
    fontSize: 12,
    color: MUTED,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: BORDER,
  },
  tabsContainer: {
    flexDirection: 'row',
    marginTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 15,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: BLUE,
  },
  tabText: {
    color: MUTED,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  activeTabText: {
    color: BLUE,
  },
  contentContainer: {
    paddingTop: 2,
  },
  postsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  postItem: {
    aspectRatio: 1,
    backgroundColor: LIGHT_BG,
  },
  postImage: {
    width: '100%',
    height: '100%',
  },
  videoListContainer: {
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  videoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 13,
  },
  videoThumbnail: {
    width: 145,
    aspectRatio: 16 / 9,
    borderRadius: 8,
    backgroundColor: LIGHT_BG,
  },
  videoDetails: {
    flex: 1,
  },
  videoTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: TEXT,
  },
  videoDuration: {
    marginTop: 6,
    fontSize: 12,
    color: MUTED,
  },
  emptyContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 55,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXT,
  },
  emptySubtitle: {
    marginTop: 7,
    fontSize: 13,
    color: MUTED,
    textAlign: 'center',
  },
});

export default UserProfileScreen;
