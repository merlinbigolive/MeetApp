export type SubscriptionTier = 'FREE' | 'VIP' | 'SVIP';
export type PaidSubscriptionTier = 'VIP' | 'SVIP';
export type AdminRole = 'MAIN_ADMIN' | 'COUNTRY_ADMIN';

export interface SubscriptionPlanConfig {
  tier: PaidSubscriptionTier;
  label: string;
  badgeLabel: string;
  enabled: boolean;
  price: number;
  currency: string;
  billingCycle: 'monthly' | 'yearly';
  perks: string;
}

export interface AdminSubscriptionState {
  masterEnabled: boolean;
  plans: Record<PaidSubscriptionTier, SubscriptionPlanConfig>;
  auditNote: string;
}

export type SocialPlatformId =
  | 'facebook'
  | 'instagram'
  | 'snapchat'
  | 'youtube'
  | 'tiktok'
  | 'x'
  | 'twitch'
  | 'website';

export interface SocialLinkItem {
  id: SocialPlatformId;
  label: string;
  handle: string;
  url: string;
  iconName:
    | 'logo-facebook'
    | 'logo-instagram'
    | 'logo-snapchat'
    | 'logo-youtube'
    | 'logo-tiktok'
    | 'logo-twitter'
    | 'logo-twitch'
    | 'globe-outline';
  enabled: boolean;
}

export interface HighlightCardItem {
  id: string;
  title: string;
  subtitle: string;
  imageUri: string;
  badgeIcon:
    | 'camera-outline'
    | 'location-outline'
    | 'airplane-outline'
    | 'bag-handle-outline';
  routeKey: string;
}

export interface FeaturedVideoItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  thumbnailUri: string;
  videoUrl: string;
  durationLabel: string;
}

export interface LatestPostItem {
  id: string;
  title: string;
  imageUri: string;
  category: string;
  readTime: string;
}

export interface FavoriteShopItem {
  id: string;
  name: string;
  price: number;
  currencySymbol: string;
  imageUri: string;
  shopUrl: string;
}

export interface CreatorProfileData {
  id: string;
  publicUserId: string;
  countryCode: string;
  name: string;
  handle: string;
  tagline: string;
  bio: string;
  verified: boolean;
  subscriptionTier: SubscriptionTier;
  subscriptionExpiryLabel?: string;
  avatarUri: string;
  coverUri: string;
  scriptOverlayText: string;
  footerBrandText: string;
  socialLinks: SocialLinkItem[];
  highlights: HighlightCardItem[];
  featuredVideo: FeaturedVideoItem;
  latestPosts: LatestPostItem[];
  favoriteItems: FavoriteShopItem[];
}
