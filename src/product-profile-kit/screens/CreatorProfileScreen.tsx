import React, { useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  INITIAL_ADMIN_SUBSCRIPTION_STATE,
  INITIAL_CREATOR_PROFILE,
} from '../data/demoCreatorProfile';
import {
  AdminSubscriptionState,
  CreatorProfileData,
  PaidSubscriptionTier,
  SocialLinkItem,
  SubscriptionTier,
} from '../types/creatorProfile';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { GoldenShineSubButton } from '../components/GoldenShineSubButton';
import { SocialLinksRow } from '../components/SocialLinksRow';
import { EditProfileModal } from '../components/EditProfileModal';
import { AdminSubscriptionPanelModal } from '../components/AdminSubscriptionPanelModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CreatorProfileScreenProps {
  profileOverride?: CreatorProfileData;
  onSaveProfile?: (updated: CreatorProfileData) => Promise<void> | void;
  onPickAvatar?: () => void;
  onPickCover?: () => void;
  allowAdminPanel?: boolean;
  allowVerifiedToggle?: boolean;
  enableMembership?: boolean;
}
const HORIZONTAL_PAD = 16;
const GRID_GAP = 10;
const TWO_COL_CARD_W = (SCREEN_WIDTH - HORIZONTAL_PAD * 2 - GRID_GAP) / 2;
const FOUR_COL_CARD_W =
  (SCREEN_WIDTH - HORIZONTAL_PAD * 2 - GRID_GAP * 3) / 4;

export const CreatorProfileScreen: React.FC<CreatorProfileScreenProps> = ({ profileOverride, onSaveProfile, onPickAvatar, onPickCover, allowAdminPanel = false, allowVerifiedToggle = false, enableMembership = false }) => {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<CreatorProfileData>(profileOverride || INITIAL_CREATOR_PROFILE);
  useEffect(() => { if (profileOverride) setProfile(profileOverride); }, [profileOverride]);
  const [adminSubState, setAdminSubState] = useState<AdminSubscriptionState>(
    INITIAL_ADMIN_SUBSCRIPTION_STATE
  );
  const [bagIds, setBagIds] = useState<string[]>([]);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [adminPanelVisible, setAdminPanelVisible] = useState(false);
  const [subSheetVisible, setSubSheetVisible] = useState(false);
  const [selectedSocial, setSelectedSocial] = useState<SocialLinkItem | null>(
    null
  );

  const handleOpenUrl = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Link Preview', url);
      }
    } catch {
      Alert.alert('Link Preview', url);
    }
  };

  const handleAddToBag = (itemId: string, itemName: string) => {
    setBagIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
    Alert.alert('Favorites Bag', `${itemName} toggled in your bag.`);
  };

  const handleSelectSubscriptionTier = (tier: SubscriptionTier) => {
    if (!adminSubState.masterEnabled) {
      Alert.alert(
        'Subscriptions Disabled',
        'Admin has turned user subscriptions OFF.'
      );
      return;
    }

    if (tier === 'VIP' || tier === 'SVIP') {
      const plan = adminSubState.plans[tier];
      if (!plan.enabled) {
        Alert.alert(
          'Plan Unavailable',
          `${plan.label} is currently turned OFF by Admin.`
        );
        return;
      }
      setProfile((prev) => ({
        ...prev,
        subscriptionTier: tier,
        subscriptionExpiryLabel: `${tier} Active · ${plan.currency}${plan.price.toFixed(2)}/${plan.billingCycle === 'monthly' ? 'mo' : 'yr'}`,
      }));
    } else {
      setProfile((prev) => ({
        ...prev,
        subscriptionTier: 'FREE',
        subscriptionExpiryLabel: 'Standard Access',
      }));
    }
    setSubSheetVisible(false);
  };

  const activePaidPlan =
    profile.subscriptionTier === 'VIP' || profile.subscriptionTier === 'SVIP'
      ? adminSubState.plans[profile.subscriptionTier]
      : null;

  const badgePriceText =
    adminSubState.masterEnabled && activePaidPlan && activePaidPlan.enabled
      ? `${activePaidPlan.currency}${activePaidPlan.price.toFixed(2)}`
      : undefined;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroSection}>
          {profile.coverUri ? <Image source={{ uri: profile.coverUri }} style={styles.coverImage} resizeMode="cover" /> : <View style={[styles.coverImage, { backgroundColor: EspressoGoldTheme.colors.cardSurface }]} />}

          <LinearGradient
            colors={[
              'rgba(23,19,17,0.12)',
              'rgba(23,19,17,0.45)',
              EspressoGoldTheme.colors.canvasBase,
            ]}
            style={styles.coverGradient}
          />

          <View
            style={[
              styles.heroTopBar,
              { paddingTop: Math.max(insets.top + 8, 16) },
            ]}
          >
            <View style={styles.scriptBlock}>
              <Text style={styles.scriptText}>
                {profile.scriptOverlayText}
              </Text>
              <Ionicons
                name="heart-outline"
                size={15}
                color="rgba(255,250,240,0.88)"
                style={styles.scriptHeart}
              />
            </View>

            <Pressable
              onPress={() => setEditModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              style={({ pressed }) => [
                styles.editPill,
                pressed && styles.pressedOpacity,
              ]}
            >
              <Ionicons
                name="create-outline"
                size={13}
                color={EspressoGoldTheme.colors.creamPrimary}
              />
              <Text style={styles.editPillText}>Edit Profile</Text>
            </Pressable>
          </View>

          <View style={styles.avatarAnchor}>
            <Pressable
              onPress={() => setEditModalVisible(true)}
              style={styles.avatarRing}
            >
              {profile.avatarUri ? <Image source={{ uri: profile.avatarUri }} style={styles.avatarImage} /> : <View style={[styles.avatarImage, { alignItems: 'center', justifyContent: 'center', backgroundColor: EspressoGoldTheme.colors.cardSurface }]}><Ionicons name="person" size={34} color={EspressoGoldTheme.colors.creamMuted} /></View>}
            </Pressable>
          </View>
        </View>

        <View style={styles.identityBlock}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.creatorName}>
              {profile.name}
            </Text>

            {profile.verified && (
              <Ionicons
                name="checkmark-circle"
                size={17}
                color={EspressoGoldTheme.colors.verifiedBlue}
              />
            )}

            {enableMembership && adminSubState.masterEnabled && (
              <GoldenShineSubButton
                tier={profile.subscriptionTier}
                priceLabel={badgePriceText}
                onPress={() => setSubSheetVisible(true)}
              />
            )}
          </View>

          <Text style={styles.taglineText}>{profile.tagline}</Text>
          <Text style={styles.bioText}>{profile.bio}</Text>

          <SocialLinksRow
            links={profile.socialLinks}
            onSelectLink={(item) => setSelectedSocial(item)}
          />
        </View>

        {profile.highlights.length > 0 && (
        <View style={styles.sectionPad}>
          <View style={styles.twoColGrid}>
            {profile.highlights.map((card) => (
              <Pressable
                key={card.id}
                onPress={() =>
                  Alert.alert(card.title, `${card.subtitle} — ${card.title}`)
                }
                style={({ pressed }) => [
                  styles.highlightCard,
                  { width: TWO_COL_CARD_W },
                  pressed && styles.pressedOpacity,
                ]}
              >
                <Image
                  source={{ uri: card.imageUri }}
                  style={styles.highlightBg}
                />
                <LinearGradient
                  colors={['rgba(18,14,12,0.12)', 'rgba(18,14,12,0.84)']}
                  style={styles.cardScrim}
                />
                <View style={styles.highlightBadge}>
                  <Ionicons
                    name={card.badgeIcon}
                    size={13}
                    color={EspressoGoldTheme.colors.creamPrimary}
                  />
                </View>
                <Text numberOfLines={1} style={styles.highlightTitle}>
                  {card.title}
                </Text>
                <Text numberOfLines={1} style={styles.highlightSub}>
                  {card.subtitle}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        )}

        {!!profile.featuredVideo.videoUrl && !!profile.featuredVideo.thumbnailUri && (
        <View style={styles.sectionPad}>
          <View style={styles.featuredCard}>
            <Pressable
              onPress={() => handleOpenUrl(profile.featuredVideo.videoUrl)}
              style={styles.featuredThumbWrap}
            >
              <Image
                source={{ uri: profile.featuredVideo.thumbnailUri }}
                style={styles.featuredThumb}
              />
              <View style={styles.playCircle}>
                <Ionicons
                  name="play"
                  size={18}
                  color={EspressoGoldTheme.colors.creamPrimary}
                />
              </View>
              <View style={styles.durationChip}>
                <Text style={styles.durationChipText}>
                  {profile.featuredVideo.durationLabel}
                </Text>
              </View>
            </Pressable>

            <View style={styles.featuredBody}>
              <Text style={styles.featuredTag}>
                {profile.featuredVideo.tag}
              </Text>
              <Text numberOfLines={2} style={styles.featuredTitle}>
                {profile.featuredVideo.title}
              </Text>
              <Text numberOfLines={3} style={styles.featuredDesc}>
                {profile.featuredVideo.description}
              </Text>
            </View>
          </View>
        </View>
        )}

        {profile.latestPosts.length > 0 && (
        <View style={styles.sectionPad}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Latest Posts</Text>
            <Pressable
              onPress={() => Alert.alert('Latest Posts', 'All posts loaded.')}
              style={styles.viewAllRow}
            >
              <Text style={styles.viewAllText}>View All</Text>
              <Ionicons
                name="arrow-forward"
                size={13}
                color={EspressoGoldTheme.colors.creamSecondary}
              />
            </Pressable>
          </View>

          <View style={styles.fourColRow}>
            {profile.latestPosts.map((post) => (
              <Pressable
                key={post.id}
                onPress={() =>
                  Alert.alert(post.title, `${post.category} · ${post.readTime}`)
                }
                style={[styles.postCard, { width: FOUR_COL_CARD_W }]}
              >
                <Image source={{ uri: post.imageUri }} style={styles.postImg} />
                <View style={styles.postFooter}>
                  <Text numberOfLines={2} style={styles.postTitle}>
                    {post.title}
                  </Text>
                  <View style={styles.miniArrow}>
                    <Ionicons
                      name="arrow-forward"
                      size={10}
                      color={EspressoGoldTheme.colors.creamPrimary}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
        )}

        {profile.favoriteItems.length > 0 && (
        <View style={styles.sectionPad}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>
              Shop My Favorites{bagIds.length > 0 ? ` (${bagIds.length})` : ''}
            </Text>
            <Pressable
              onPress={() =>
                Alert.alert('Shop Favorites', 'Opening creator storefront.')
              }
              style={styles.viewAllRow}
            >
              <Text style={styles.viewAllText}>View Shop</Text>
              <Ionicons
                name="arrow-forward"
                size={13}
                color={EspressoGoldTheme.colors.creamSecondary}
              />
            </Pressable>
          </View>

          <View style={styles.fourColRow}>
            {profile.favoriteItems.map((item) => {
              const inBag = bagIds.includes(item.id);
              return (
                <View
                  key={item.id}
                  style={[styles.shopCard, { width: FOUR_COL_CARD_W }]}
                >
                  <Image
                    source={{ uri: item.imageUri }}
                    style={styles.shopImg}
                  />
                  <View style={styles.shopFooter}>
                    <View style={styles.shopMeta}>
                      <Text numberOfLines={1} style={styles.shopName}>
                        {item.name}
                      </Text>
                      <Text style={styles.shopPrice}>
                        {item.currencySymbol}
                        {item.price.toFixed(2)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => handleAddToBag(item.id, item.name)}
                      style={[
                        styles.cartBtn,
                        inBag && styles.cartBtnActive,
                      ]}
                    >
                      <Ionicons
                        name={inBag ? 'checkmark' : 'cart-outline'}
                        size={11}
                        color={
                          inBag
                            ? '#1A1208'
                            : EspressoGoldTheme.colors.creamPrimary
                        }
                      />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
        )}

        <View style={styles.footerBlock}>
          <View style={styles.footerBrandRow}>
            <Text style={styles.footerBrandText}>
              {profile.footerBrandText}
            </Text>
            <Ionicons
              name="heart"
              size={12}
              color={EspressoGoldTheme.colors.creamMuted}
            />
          </View>
          <Text style={styles.footerLinksText}>
            Privacy   |   Terms   |   Contact
          </Text>
        </View>
      </ScrollView>

      <AdminSubscriptionPanelModal
        visible={allowAdminPanel && adminPanelVisible}
        profile={profile}
        adminState={adminSubState}
        onClose={() => setAdminPanelVisible(false)}
        onApplyAdminUpdate={({
          nextAdminState,
          assignedUserTier,
          expiryLabel,
        }) => {
          setAdminSubState(nextAdminState);
          setProfile((prev) => ({
            ...prev,
            subscriptionTier: assignedUserTier,
            subscriptionExpiryLabel: expiryLabel,
          }));
          Alert.alert(
            'Admin Panel Synced',
            `Feature ${nextAdminState.masterEnabled ? 'ON' : 'OFF'} · User Tier: ${assignedUserTier} · VIP ${nextAdminState.plans.VIP.currency}${nextAdminState.plans.VIP.price.toFixed(2)} · SVIP ${nextAdminState.plans.SVIP.currency}${nextAdminState.plans.SVIP.price.toFixed(2)}`
          );
        }}
      />

      <EditProfileModal
        visible={editModalVisible}
        profile={profile}
        masterSubEnabled={adminSubState.masterEnabled}
        onOpenAdminPanel={allowAdminPanel ? () => {
          setEditModalVisible(false);
          setTimeout(() => setAdminPanelVisible(true), 120);
        } : undefined}
        onPickAvatar={onPickAvatar}
        onPickCover={onPickCover}
        allowVerifiedToggle={allowVerifiedToggle}
        onClose={() => setEditModalVisible(false)}
        onSave={async (updated) => { if (onSaveProfile) await onSaveProfile(updated); setProfile(updated); }}
      />

      <Modal
        visible={enableMembership && subSheetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSubSheetVisible(false)}
      >
        <View style={styles.modalDim}>
          <View style={styles.subModalCard}>
            <Text style={styles.subModalTitle}>Golden Shine Membership</Text>
            <Text style={styles.subModalSub}>
              Current Tier: {profile.subscriptionTier} ·{' '}
              {profile.subscriptionExpiryLabel}
            </Text>

            {(['VIP', 'SVIP'] as PaidSubscriptionTier[]).map((tierId) => {
              const plan = adminSubState.plans[tierId];
              return (
                <Pressable
                  key={tierId}
                  onPress={() => handleSelectSubscriptionTier(tierId)}
                  style={[
                    styles.subOptionBtn,
                    profile.subscriptionTier === tierId && styles.subOptionActive,
                    !plan.enabled && styles.subOptionDisabled,
                  ]}
                >
                  <View style={styles.subOptionTop}>
                    <Text style={styles.subOptionTitle}>
                      {plan.label} ({plan.currency}
                      {plan.price.toFixed(2)}/
                      {plan.billingCycle === 'monthly' ? 'mo' : 'yr'})
                    </Text>
                    <Text style={styles.planTag}>
                      {plan.enabled ? 'ON' : 'OFF'}
                    </Text>
                  </View>
                  <Text style={styles.subOptionDesc}>{plan.perks}</Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => handleSelectSubscriptionTier('FREE')}
              style={[
                styles.subOptionBtn,
                profile.subscriptionTier === 'FREE' && styles.subOptionActive,
              ]}
            >
              <Text style={styles.subOptionTitle}>FREE (Standard)</Text>
              <Text style={styles.subOptionDesc}>
                Standard creator profile access
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSubSheetVisible(false)}
              style={styles.dismissBtn}
            >
              <Text style={styles.dismissText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={selectedSocial !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedSocial(null)}
      >
        <View style={styles.modalDim}>
          <View style={styles.subModalCard}>
            <Text style={styles.subModalTitle}>
              {selectedSocial?.label ?? 'Social Link'}
            </Text>
            <Text style={styles.subModalSub}>{selectedSocial?.handle}</Text>
            <Text style={styles.urlPreview}>{selectedSocial?.url}</Text>

            <View style={styles.socialModalActions}>
              <Pressable
                onPress={() => {
                  const target = selectedSocial?.url;
                  setSelectedSocial(null);
                  if (target) handleOpenUrl(target);
                }}
                style={styles.openLinkBtn}
              >
                <Text style={styles.openLinkText}>Open Link</Text>
              </Pressable>
              <Pressable
                onPress={() => setSelectedSocial(null)}
                style={styles.dismissBtn}
              >
                <Text style={styles.dismissText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
  },
  scrollContainer: {
    flexGrow: 1,
  },
  heroSection: {
    width: '100%',
    height: 252,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: 220,
  },
  coverGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 222,
  },
  heroTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: HORIZONTAL_PAD,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  scriptBlock: {
    marginTop: 4,
  },
  scriptText: {
    fontStyle: 'italic',
    fontWeight: '600',
    fontSize: 20,
    lineHeight: 22,
    color: 'rgba(255, 250, 240, 0.92)',
  },
  scriptHeart: {
    marginTop: 2,
    marginLeft: 18,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.glassPill,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.glassPillBorder,
  },
  editPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  pressedOpacity: {
    opacity: 0.85,
  },
  avatarAnchor: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  avatarRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    padding: 2.5,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 37,
  },
  identityBlock: {
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  creatorName: {
    fontSize: 22,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    letterSpacing: 0.2,
  },
  taglineText: {
    marginTop: 5,
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 1.5,
    color: EspressoGoldTheme.colors.creamMuted,
    textAlign: 'center',
  },
  bioText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 17,
    color: EspressoGoldTheme.colors.creamSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  sectionPad: {
    paddingHorizontal: HORIZONTAL_PAD,
    marginBottom: 16,
  },
  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  highlightCard: {
    height: 112,
    borderRadius: EspressoGoldTheme.radii.card,
    overflow: 'hidden',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    justifyContent: 'flex-end',
    padding: 10,
  },
  highlightBg: {
    ...StyleSheet.absoluteFillObject,
  },
  cardScrim: {
    ...StyleSheet.absoluteFillObject,
  },
  highlightBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.badgeDarkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  highlightSub: {
    fontSize: 9.5,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 1,
  },
  featuredCard: {
    flexDirection: 'row',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: EspressoGoldTheme.radii.card,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    overflow: 'hidden',
  },
  featuredThumbWrap: {
    width: '46%',
    minHeight: 132,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredThumb: {
    ...StyleSheet.absoluteFillObject,
  },
  playCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(20, 16, 13, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationChip: {
    position: 'absolute',
    bottom: 7,
    right: 7,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(15, 12, 10, 0.82)',
  },
  durationChipText: {
    fontSize: 9,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  featuredBody: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  featuredTag: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: EspressoGoldTheme.colors.goldLight,
  },
  featuredTitle: {
    marginTop: 3,
    fontSize: 15,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  featuredDesc: {
    marginTop: 5,
    fontSize: 10.5,
    lineHeight: 14.5,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewAllText: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  fourColRow: {
    flexDirection: 'row',
    gap: GRID_GAP,
  },
  postCard: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  postImg: {
    width: '100%',
    height: 68,
  },
  postFooter: {
    padding: 6,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
  },
  postTitle: {
    flex: 1,
    fontSize: 8.5,
    lineHeight: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  miniArrow: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopCard: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  shopImg: {
    width: '100%',
    height: 68,
  },
  shopFooter: {
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 3,
  },
  shopMeta: {
    flex: 1,
  },
  shopName: {
    fontSize: 8.5,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  shopPrice: {
    fontSize: 8,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 1,
  },
  cartBtn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBtnActive: {
    backgroundColor: EspressoGoldTheme.colors.goldMid,
  },
  footerBlock: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
    alignItems: 'center',
    gap: 4,
  },
  footerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerBrandText: {
    fontSize: 12,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  footerLinksText: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  modalDim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  subModalCard: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    padding: 18,
  },
  subModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  subModalSub: {
    fontSize: 12,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 4,
    marginBottom: 14,
  },
  subOptionBtn: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    marginBottom: 8,
  },
  subOptionActive: {
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  subOptionDisabled: {
    opacity: 0.45,
  },
  subOptionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subOptionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  planTag: {
    fontSize: 10,
    fontWeight: '800',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  subOptionDesc: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 2,
  },
  urlPreview: {
    fontSize: 12,
    color: EspressoGoldTheme.colors.goldLight,
    marginBottom: 14,
  },
  socialModalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  openLinkBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: EspressoGoldTheme.colors.goldMid,
    alignItems: 'center',
  },
  openLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#221403',
  },
  dismissBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  dismissText: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
});
