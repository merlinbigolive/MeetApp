import {
  AdminSubscriptionState,
  CreatorProfileData,
} from '../types/creatorProfile';

export const INITIAL_ADMIN_SUBSCRIPTION_STATE: AdminSubscriptionState = {
  masterEnabled: true,
  plans: {
    VIP: {
      tier: 'VIP',
      label: 'VIP Shine',
      badgeLabel: 'VIP SHINE',
      enabled: true,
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
  id: 'usr_maya_88492014',
  publicUserId: '88492014',
  countryCode: 'IN',
  name: 'Maya Johnson',
  handle: '@mayajohnson',
  tagline: 'TRAVEL · LIFESTYLE · CONTENT CREATOR',
  bio: 'Exploring beautiful places, sharing travel tips, style inspiration and real moments around the world.',
  verified: true,
  subscriptionTier: 'VIP',
  subscriptionExpiryLabel: 'Golden Shine Active · 28d left',
  avatarUri:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=512&q=85',
  coverUri:
    'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1080&q=85',
  scriptOverlayText: 'Travel\nExplore\nCreate',
  footerBrandText: 'Maya Johnson',
  socialLinks: [
    {
      id: 'instagram',
      label: 'Instagram',
      handle: '@mayajohnson',
      url: 'https://instagram.com/mayajohnson',
      iconName: 'logo-instagram',
      enabled: true,
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      handle: '@maya.travels',
      url: 'https://tiktok.com/@maya.travels',
      iconName: 'logo-tiktok',
      enabled: true,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      handle: '@MayaJohnsonVlog',
      url: 'https://youtube.com/@MayaJohnsonVlog',
      iconName: 'logo-youtube',
      enabled: true,
    },
    {
      id: 'pinterest',
      label: 'Pinterest',
      handle: '@mayajohnsonpins',
      url: 'https://pinterest.com/mayajohnsonpins',
      iconName: 'logo-pinterest',
      enabled: true,
    },
    {
      id: 'x',
      label: 'X (Twitter)',
      handle: '@mayajohnson_x',
      url: 'https://x.com/mayajohnson_x',
      iconName: 'logo-twitter',
      enabled: true,
    },
    {
      id: 'email',
      label: 'Email',
      handle: 'hello@mayajohnson.studio',
      url: 'mailto:hello@mayajohnson.studio',
      iconName: 'mail-outline',
      enabled: true,
    },
  ],
  highlights: [
    {
      id: 'hl_outfits',
      title: 'My Outfits',
      subtitle: 'Shop my looks',
      imageUri:
        'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=500&q=80',
      badgeIcon: 'camera-outline',
      routeKey: 'outfits',
    },
    {
      id: 'hl_blog',
      title: 'Travel Blog',
      subtitle: 'Tips & Guides',
      imageUri:
        'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80',
      badgeIcon: 'location-outline',
      routeKey: 'blog',
    },
    {
      id: 'hl_destinations',
      title: 'Destinations',
      subtitle: 'My favorite places',
      imageUri:
        'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=500&q=80',
      badgeIcon: 'airplane-outline',
      routeKey: 'destinations',
    },
    {
      id: 'hl_essentials',
      title: 'My Essentials',
      subtitle: 'Travel must-haves',
      imageUri:
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=500&q=80',
      badgeIcon: 'bag-handle-outline',
      routeKey: 'essentials',
    },
  ],
  featuredVideo: {
    id: 'vid_santorini_01',
    tag: 'FEATURED VIDEO',
    title: 'A Day in Santorini',
    description:
      'Exploring hidden gems, eating local food and enjoying the most beautiful views in Greece.',
    thumbnailUri:
      'https://images.unsplash.com/photo-1613395877344-13d4a8e0d49e?auto=format&fit=crop&w=900&q=80',
    videoUrl: 'https://youtube.com/@MayaJohnsonVlog',
    durationLabel: '12:48',
  },
  latestPosts: [
    {
      id: 'post_1',
      title: 'My 5 Travel Tips for Greece',
      imageUri:
        'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=500&q=80',
      category: 'Guides',
      readTime: '4 min read',
    },
    {
      id: 'post_2',
      title: "What's in My Travel Bag?",
      imageUri:
        'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=500&q=80',
      category: 'Gear',
      readTime: '5 min read',
    },
    {
      id: 'post_3',
      title: 'Top 10 Beaches in Europe',
      imageUri:
        'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80',
      category: 'Escapes',
      readTime: '6 min read',
    },
    {
      id: 'post_4',
      title: 'A Week in Amalfi Coast',
      imageUri:
        'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=500&q=80',
      category: 'Itinerary',
      readTime: '7 min read',
    },
  ],
  favoriteItems: [
    {
      id: 'item_sunglasses',
      name: 'Sunglasses',
      price: 49.0,
      currencySymbol: '$',
      imageUri:
        'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=400&q=80',
      shopUrl: 'https://example.com/shop/sunglasses',
    },
    {
      id: 'item_hat',
      name: 'Straw Hat',
      price: 39.0,
      currencySymbol: '$',
      imageUri:
        'https://images.unsplash.com/photo-1521369909029-2afed882baee?auto=format&fit=crop&w=400&q=80',
      shopUrl: 'https://example.com/shop/straw-hat',
    },
    {
      id: 'item_bag',
      name: 'Beach Bag',
      price: 59.0,
      currencySymbol: '$',
      imageUri:
        'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=400&q=80',
      shopUrl: 'https://example.com/shop/beach-bag',
    },
    {
      id: 'item_camera',
      name: 'Camera',
      price: 599.0,
      currencySymbol: '$',
      imageUri:
        'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=80',
      shopUrl: 'https://example.com/shop/camera',
    },
  ],
};
