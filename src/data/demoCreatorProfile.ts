import {
  AdminSubscriptionState,
  CreatorProfileData,
} from '../types/creatorProfile';

// Safe empty defaults only. Real profile and entitlement data must come from
// the authenticated MEEi account and trusted server-side sources.
export const INITIAL_ADMIN_SUBSCRIPTION_STATE: AdminSubscriptionState = {
  masterEnabled: false,
  plans: {
    VIP: {
      tier: 'VIP',
      label: 'VIP',
      badgeLabel: 'VIP',
      enabled: false,
      price: 0,
      currency: '',
      billingCycle: 'monthly',
      perks: '',
    },
    SVIP: {
      tier: 'SVIP',
      label: 'SVIP',
      badgeLabel: 'SVIP',
      enabled: false,
      price: 0,
      currency: '',
      billingCycle: 'monthly',
      perks: '',
    },
  },
  auditNote: '',
};

export const INITIAL_CREATOR_PROFILE: CreatorProfileData = {
  id: '',
  publicUserId: '',
  countryCode: '',
  name: '',
  handle: '',
  tagline: '',
  bio: '',
  verified: false,
  subscriptionTier: 'FREE',
  subscriptionExpiryLabel: '',
  avatarUri: '',
  coverUri: '',
  scriptOverlayText: '',
  footerBrandText: '',
  // Keep the original PRODUCT v6 social icons visible without demo accounts.
  // Links stay disabled until real, authenticated social-link persistence exists.
  socialLinks: [
    {
      id: 'facebook',
      label: 'Facebook',
      handle: '',
      url: '',
      iconName: 'logo-facebook',
      enabled: false,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      handle: '',
      url: '',
      iconName: 'logo-instagram',
      enabled: false,
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      handle: '',
      url: '',
      iconName: 'logo-tiktok',
      enabled: false,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      handle: '',
      url: '',
      iconName: 'logo-youtube',
      enabled: false,
    },
    {
      id: 'pinterest',
      label: 'Pinterest',
      handle: '',
      url: '',
      iconName: 'logo-pinterest',
      enabled: false,
    },
    {
      id: 'x',
      label: 'X (Twitter)',
      handle: '',
      url: '',
      iconName: 'logo-twitter',
      enabled: false,
    },
    {
      id: 'email',
      label: 'Email',
      handle: '',
      url: '',
      iconName: 'mail-outline',
      enabled: false,
    },
  ],
  highlights: [],
  featuredVideo: {
    id: '',
    tag: '',
    title: '',
    description: '',
    thumbnailUri: '',
    videoUrl: '',
    durationLabel: '',
  },
  latestPosts: [],
  favoriteItems: [],
};
