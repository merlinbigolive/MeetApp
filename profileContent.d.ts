export type ProfileContentPost = { post_type?: string | null; content_category?: string | null; created_at?: string | null };
export function getProfileContentByTab<T extends ProfileContentPost>(posts: T[] | null | undefined): { posts: T[]; videos: T[] };
