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
  socialLinks: [],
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
