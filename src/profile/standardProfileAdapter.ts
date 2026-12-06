/**
 * Read-only adapter for the existing MEEi standard-profile data.
 *
 * This module is intentionally not wired to a screen yet. It does not fetch data,
 * mutate state, call Supabase, or infer entitlements. Unknown backend fields remain
 * null instead of being rendered as fabricated values.
 */

export type ProfileMediaSource = {
  uri: string;
  type: 'image' | 'video';
  name?: string;
  storagePath?: string;
};

export type ProfilePostSource = {
  id: string;
  post_type: 'photo' | 'video' | 'text';
  caption: string | null;
  created_at: string;
  visibility: string;
  content_category: string | null;
  media: ProfileMediaSource;
};

export type StandardProfileSource = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  profession_category: string | null;
  website_url?: string | null;
  activity_status?: string | null;
  is_private?: boolean;
  account_type?: 'personal' | 'business';
  business_name?: string | null;
  business_category?: string | null;
  business_description?: string | null;
};

export type StandardProfileAdapterInput = {
  profile: StandardProfileSource;
  viewerId: string | null;
  isFollowing: boolean;
  hasPendingFollowRequest: boolean;
  covers: readonly ProfileMediaSource[];
  publishedPosts: readonly ProfilePostSource[];
  fansCount: number | null;
  followingCount: number | null;
};

export type StandardProfileViewModel = {
  mode: 'owner' | 'visitor';
  isPrivateLocked: boolean;
  identity: {
    displayName: string;
    username: string;
    /** No verified live Public User ID source is currently available. */
    publicUserId: null;
  };
  bio: string | null;
  websiteUrl: string | null;
  profession: string | null;
  activityStatus: string | null;
  accountType: 'personal' | 'business' | null;
  business: {
    name: string | null;
    category: string | null;
    description: string | null;
  };
  /** Approved social fields are not yet persisted/read by the active app. */
  socialLinks: {
    facebook: null;
    instagram: null;
    snapchat: null;
    youtube: null;
    tiktok: null;
    x: null;
  };
  media: readonly ProfileMediaSource[];
  posts: readonly ProfilePostSource[];
  stats: {
    fans: number | null;
    following: number | null;
    /** Do not substitute zero until a trusted ledger source exists. */
    beans: null;
    diamonds: null;
  };
  relationship: {
    isFollowing: boolean;
    hasPendingFollowRequest: boolean;
  };
  actions: {
    canEditProfile: boolean;
    canFollow: boolean;
    canMessage: boolean;
    canChangePublicId: false;
    canSubscribe: false;
  };
  features: {
    showVideosTab: false;
    showBirthdayMarquee: false;
  };
};

export function buildStandardProfileViewModel(
  input: StandardProfileAdapterInput,
): StandardProfileViewModel {
  const isOwner = !!input.viewerId && input.viewerId === input.profile.id;
  const isPrivateLocked =
    !isOwner && !!input.profile.is_private && !input.isFollowing;

  return {
    mode: isOwner ? 'owner' : 'visitor',
    isPrivateLocked,
    identity: {
      displayName: input.profile.display_name,
      username: input.profile.username,
      publicUserId: null,
    },
    bio: isPrivateLocked ? null : input.profile.bio,
    websiteUrl: isPrivateLocked ? null : input.profile.website_url ?? null,
    profession: isPrivateLocked ? null : input.profile.profession_category,
    activityStatus: isPrivateLocked ? null : input.profile.activity_status ?? null,
    accountType: input.profile.account_type ?? null,
    business: {
      name: isPrivateLocked ? null : input.profile.business_name ?? null,
      category: isPrivateLocked ? null : input.profile.business_category ?? null,
      description: isPrivateLocked ? null : input.profile.business_description ?? null,
    },
    socialLinks: {
      facebook: null,
      instagram: null,
      snapchat: null,
      youtube: null,
      tiktok: null,
      x: null,
    },
    media: isPrivateLocked ? [] : input.covers.slice(0, 3),
    posts: isPrivateLocked ? [] : input.publishedPosts,
    stats: {
      fans: isPrivateLocked ? null : input.fansCount,
      following: isPrivateLocked ? null : input.followingCount,
      beans: null,
      diamonds: null,
    },
    relationship: {
      isFollowing: input.isFollowing,
      hasPendingFollowRequest: input.hasPendingFollowRequest,
    },
    actions: {
      canEditProfile: isOwner,
      canFollow: !isOwner,
      canMessage: !isOwner && !isPrivateLocked,
      canChangePublicId: false,
      canSubscribe: false,
    },
    features: {
      showVideosTab: false,
      showBirthdayMarquee: false,
    },
  };
}
