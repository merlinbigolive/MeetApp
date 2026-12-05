import {
  AdminSubscriptionState,
  CreatorProfileData,
} from '../types/creatorProfile';

export const INITIAL_ADMIN_SUBSCRIPTION_STATE: AdminSubscriptionState = {
  masterEnabled: false,
  plans: {
    VIP: {
      tier: 'VIP',
      label: 'VIP Shine',
      badgeLabel: 'VIP SHINE',
      enabled: false,
      price: 9.99,
      currency: '$',
      billingCycle: 'monthly',
      perks: 'Golden Shine badge beside name + priority creator room access',
    },
    SVIP: {
      tier: 'SVIP',
      label: 'SVIP Gold',
      badgeLabel: 'SVIP GOLD',
      enabled: true,
      price: 24.99,
      currency: '$',
      billingCycle: 'monthly',
      perks: '24k Golden Shine + exclusive creator drops & VIP support',
    },
  },
  auditNote: 'Synced with Admin Subscription Controls',
};

export const INITIAL_CREATOR_PROFILE: CreatorProfileData = {
  id: 'demo_creator_profile',
  publicUserId: '',
  countryCode: 'IN',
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
  highlights: [],,
  featuredVideo: {
    id: 'vid_santorini_01',
    tag: 'FEATURED VIDEO',
    title: 'A Day in Santorini',
    description:
      'Exploring hidden gems, eating local food and enjoying the most beautiful views in Greece.',
    thumbnailUri:
      'https://images.unsplash.com/photo-1613395877344-13d4a8e0d49e?auto=format&fit=crop&w=900&q=80',
    videoUrl: '',
    durationLabel: '12:48',
  },
  latestPosts: [],,
  favoriteItems: [],,
};
