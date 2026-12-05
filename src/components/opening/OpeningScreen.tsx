import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DEFAULT_OPENING_TAGLINE,
  DEFAULT_SAFE_AUTH_ERROR_MESSAGE,
  sanitizeOpeningTagline,
  sanitizeSafeAuthErrorMessage,
} from '../../types/opening';
import type { OpeningScreenProps } from '../../types/opening';
import { GmailEnvelopeIcon } from './GmailEnvelopeIcon';
import { OpeningBackdrop } from './OpeningBackdrop';

const MIN_TOUCH_TARGET = 52;

// Only the four timing values are reused from the supplied choreography.
// The incompatible espresso morph, photo deck, and grid visuals are not rendered.
const MOTION_TIMING = {
  titleReveal: 750,
  taglineReveal: 950,
  nonVisualBeat: 800,
  gmailReveal: 850,
} as const;

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  tagline = DEFAULT_OPENING_TAGLINE,
  isAuthenticating = false,
  authErrorMessage = null,
  onPressGmailSignIn,
  onClearAuthError,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [localAuthLoading, setLocalAuthLoading] = useState(false);
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(14)).current;
  const titleScale = useRef(new Animated.Value(0.95)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslateY = useRef(new Animated.Value(10)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaTranslateY = useRef(new Animated.Value(12)).current;
  const ctaScale = useRef(new Animated.Value(0.96)).current;

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    const intro = Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: MOTION_TIMING.titleReveal,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: MOTION_TIMING.titleReveal,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(titleScale, {
          toValue: 1,
          duration: MOTION_TIMING.titleReveal,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: MOTION_TIMING.taglineReveal,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(taglineTranslateY, {
          toValue: 0,
          duration: MOTION_TIMING.taglineReveal,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
      // The source's grid-collapse visuals are intentionally omitted.
      // Keep only its timing as a quiet transition beat before the Gmail CTA.
      Animated.delay(MOTION_TIMING.nonVisualBeat),
      Animated.parallel([
        Animated.timing(ctaOpacity, {
          toValue: 1,
          duration: MOTION_TIMING.gmailReveal,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(ctaTranslateY, {
          toValue: 0,
          duration: MOTION_TIMING.gmailReveal,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(ctaScale, {
          toValue: 1,
          duration: MOTION_TIMING.gmailReveal,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
    ]);

    intro.start();
    return () => intro.stop();
  }, [
    titleOpacity,
    titleTranslateY,
    titleScale,
    taglineOpacity,
    taglineTranslateY,
    ctaOpacity,
    ctaTranslateY,
    ctaScale,
  ]);

  useEffect(() => {
    if (isAuthenticating) setLocalAuthError(null);
  }, [isAuthenticating]);

  const titleAnimatedStyle = {
    opacity: titleOpacity,
    transform: [{ translateY: titleTranslateY }, { scale: titleScale }],
  };
  const taglineAnimatedStyle = {
    opacity: taglineOpacity,
    transform: [{ translateY: taglineTranslateY }],
  };
  const ctaAnimatedStyle = {
    opacity: ctaOpacity,
    transform: [{ translateY: ctaTranslateY }, { scale: ctaScale }],
  };

  const resolvedTagline = useMemo(
    () => sanitizeOpeningTagline(tagline, DEFAULT_OPENING_TAGLINE),
    [tagline]
  );
  const externalSafeError = useMemo(
    () => sanitizeSafeAuthErrorMessage(authErrorMessage),
    [authErrorMessage]
  );
  const visibleErrorMessage = externalSafeError ?? localAuthError;
  const busy = Boolean(isAuthenticating || localAuthLoading);

  const handlePressIn = useCallback(() => {
    if (busy) return;
    Animated.spring(ctaScale, {
      toValue: 0.97,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [busy, ctaScale]);

  const handlePressOut = useCallback(() => {
    Animated.spring(ctaScale, {
      toValue: 1,
      friction: 7,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [ctaScale]);

  const handleGmailPress = useCallback(async () => {
    if (busy) return;
    setLocalAuthError(null);
    onClearAuthError?.();

    if (typeof onPressGmailSignIn !== 'function') {
      setLocalAuthError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
      return;
    }

    setLocalAuthLoading(true);
    try {
      const outcome = await onPressGmailSignIn();
      if (outcome && outcome.success === false) {
        setLocalAuthError(
          sanitizeSafeAuthErrorMessage(outcome.errorMessage) ??
            DEFAULT_SAFE_AUTH_ERROR_MESSAGE
        );
      }
    } catch {
      setLocalAuthError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
    } finally {
      setLocalAuthLoading(false);
    }
  }, [busy, onClearAuthError, onPressGmailSignIn]);

  const topSafePadding = Math.max(insets.top, 16) + 12;
  const bottomSafePadding = Math.max(insets.bottom, 20) + 16;
  const isCompactWidth = windowWidth < 340;
  const isCompactHeight = windowHeight < 620;
  const titleFontSize = isCompactWidth ? 36 : 44;
  const horizontalMargin = isCompactWidth ? 16 : 24;

  return (
    <View style={styles.root} testID="opening-screen">
      <OpeningBackdrop isActive={!busy} />
      <StatusBar barStyle="light-content" backgroundColor="#050914" />
      <View
        style={[
          styles.content,
          {
            paddingTop: topSafePadding,
            paddingBottom: bottomSafePadding,
            paddingLeft: horizontalMargin + Math.max(insets.left, 0),
            paddingRight: horizontalMargin + Math.max(insets.right, 0),
          },
        ]}
      >
        <View style={[styles.brandBlock, isCompactHeight && styles.brandBlockCompact]}>
          <Animated.Text
            testID="opening-brand-title"
            accessibilityRole="header"
            style={[styles.brandTitle, { fontSize: titleFontSize }, titleAnimatedStyle]}
          >
            MEEi
          </Animated.Text>
          <Animated.Text
            testID="opening-tagline"
            style={[styles.taglineText, taglineAnimatedStyle]}
          >
            {resolvedTagline}
          </Animated.Text>
        </View>

        <Animated.View style={[styles.actionBlock, ctaAnimatedStyle]}>
          {visibleErrorMessage !== null && (
            <View
              testID="opening-auth-error"
              style={styles.errorBanner}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Text style={styles.errorText}>{visibleErrorMessage}</Text>
            </View>
          )}
          <Pressable
            testID="gmail-signin-button"
            onPress={handleGmailPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Gmail"
            accessibilityState={{ disabled: busy, busy }}
            style={({ pressed }) => [
              styles.gmailButton,
              busy && styles.gmailButtonDisabled,
              pressed && !busy && styles.gmailButtonPressed,
            ]}
          >
            <View style={styles.buttonInnerRow}>
              {busy ? (
                <ActivityIndicator size="small" color="#38BDF8" />
              ) : (
                <GmailEnvelopeIcon size={22} testID="gmail-signin-icon" />
              )}
              <Text style={styles.gmailButtonLabel} numberOfLines={1}>Gmail</Text>
            </View>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: '#050914',
  },
  content: {
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandBlock: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 24,
  },
  brandBlockCompact: {
    paddingBottom: 12,
  },
  brandTitle: {
    color: '#F8FAFC',
    fontWeight: '800',
    letterSpacing: 1.6,
    textAlign: 'center',
  },
  taglineText: {
    color: '#CBD5E1',
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: 0.4,
    textAlign: 'center',
    maxWidth: 320,
    marginTop: 14,
  },
  actionBlock: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 12,
  },
  errorBanner: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(127, 29, 29, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
  },
  errorText: {
    color: '#FECACA',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '500',
  },
  gmailButton: {
    width: '100%',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 20,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gmailButtonPressed: {
    backgroundColor: 'rgba(23, 37, 64, 0.96)',
    borderColor: 'rgba(56, 189, 248, 0.5)',
  },
  gmailButtonDisabled: {
    opacity: 0.72,
  },
  buttonInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  gmailButtonLabel: {
    color: '#F8FAFC',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
