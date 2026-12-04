export type GmailSignInResult =
  | { success: true }
  | { success: false; errorMessage?: string | null };

export type OpeningAuthHandler = () =>
  | Promise<GmailSignInResult | void>
  | GmailSignInResult
  | void;

export interface OpeningScreenProps {
  tagline?: string | null;
  isAuthenticating?: boolean;
  authErrorMessage?: string | null;
  onPressGmailSignIn?: OpeningAuthHandler;
  onClearAuthError?: () => void;
}

export interface GmailSignInButtonProps {
  label?: 'Gmail';
  isLoading?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  testID?: string;
}

export interface BrandHeroHeaderProps {
  title?: 'MEEi';
  tagline?: string | null;
}

export interface OpeningBackdropProps {
  isActive?: boolean;
}

export interface GmailEnvelopeIconProps {
  size?: number;
  testID?: string;
}

export const DEFAULT_OPENING_TAGLINE = 'Social, Live, Gossip, Fun';

export const DEFAULT_SAFE_AUTH_ERROR_MESSAGE =
  'Unable to sign in with Gmail right now. Please try again.';

const APPROVED_USER_FACING_AUTH_MESSAGES = new Set<string>([
  DEFAULT_SAFE_AUTH_ERROR_MESSAGE,
  'Google sign-in was cancelled.',
  'Please check your internet connection and try again.',
  'Sign-in is temporarily unavailable. Please try again later.',
]);

const MAX_TAGLINE_LENGTH = 90;

export function sanitizeOpeningTagline(
  rawTagline: unknown,
  fallback = DEFAULT_OPENING_TAGLINE
): string {
  const safeFallback =
    typeof fallback === 'string' && fallback.trim().length > 0
      ? fallback.replace(/\s+/g, ' ').trim()
      : DEFAULT_OPENING_TAGLINE;

  if (typeof rawTagline !== 'string') {
    return safeFallback;
  }

  const normalized = rawTagline.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return safeFallback;
  }

  if (normalized.length <= MAX_TAGLINE_LENGTH) {
    return normalized;
  }

  return `${normalized.slice(0, MAX_TAGLINE_LENGTH - 1).trimEnd()}…`;
}

export function sanitizeSafeAuthErrorMessage(
  rawError: unknown,
  fallback = DEFAULT_SAFE_AUTH_ERROR_MESSAGE
): string | null {
  if (rawError === null || rawError === undefined) {
    return null;
  }

  const safeFallback =
    typeof fallback === 'string' &&
    APPROVED_USER_FACING_AUTH_MESSAGES.has(fallback.trim())
      ? fallback.trim()
      : DEFAULT_SAFE_AUTH_ERROR_MESSAGE;

  if (typeof rawError !== 'string') {
    return safeFallback;
  }

  const normalized = rawError.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return null;
  }

  // Only allow explicitly approved, non-technical user-facing messages
  if (APPROVED_USER_FACING_AUTH_MESSAGES.has(normalized)) {
    return normalized;
  }

  return safeFallback;
}

function clampBoundedIconSize(value: number): number {
  return Math.max(16, Math.min(Math.round(value), 40));
}

export function sanitizeIconSize(rawSize: unknown, fallback = 22): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback)
      ? clampBoundedIconSize(fallback)
      : 22;

  if (typeof rawSize !== 'number' || !Number.isFinite(rawSize)) {
    return safeFallback;
  }

  return clampBoundedIconSize(rawSize);
}
