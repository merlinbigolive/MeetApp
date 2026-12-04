import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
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

  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(14);
  const titleScale = useSharedValue(0.95);
  const taglineOpacity = useSharedValue(0);
  const taglineTranslateY = useSharedValue(10);
  const ctaOpacity = useSharedValue(0);
  const ctaTranslateY = useSharedValue(12);
  const ctaPressScale = useSharedValue(1);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    titleOpacity.value = withTiming(1, { duration: 460, easing: ease });
    titleTranslateY.value = withTiming(0, { duration: 460, easing: ease });
    titleScale.value = withTiming(1, { duration: 460, easing: ease });
    taglineOpacity.value = withDelay(170, withTiming(1, { duration: 420, easing: ease }));
    taglineTranslateY.value = withDelay(170, withTiming(0, { duration: 420, easing: ease }));
    ctaOpacity.value = withDelay(290, withTiming(1, { duration: 420, easing: ease }));
    ctaTranslateY.value = withDelay(290, withTiming(0, { duration: 420, easing: ease }));

    return () => {
      cancelAnimation(titleOpacity);
      cancelAnimation(titleTranslateY);
      cancelAnimation(titleScale);
      cancelAnimation(taglineOpacity);
      cancelAnimation(taglineTranslateY);
      cancelAnimation(ctaOpacity);
      cancelAnimation(ctaTranslateY);
      cancelAnimation(ctaPressScale);
    };
  }, [
    titleOpacity, titleTranslateY, titleScale, taglineOpacity,
    taglineTranslateY, ctaOpacity, ctaTranslateY, ctaPressScale,
  ]);

  useEffect(() => {
    if (isAuthenticating) setLocalAuthError(null);
  }, [isAuthenticating]);

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }, { scale: titleScale.value }],
  }));
  const taglineAnimatedStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{ translateY: taglineTranslateY.value }],
  }));
  const ctaAnimatedStyle = useAnimatedStyle(() => ({
    opacity: ctaOpacity.value,
    transform: [{ translateY: ctaTranslateY.value }, { scale: ctaPressScale.value }],
  }));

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
    if (!busy) ctaPressScale.value = withTiming(0.97, {
      duration: 110, easing: Easing.out(Easing.quad),
    });
  }, [busy, ctaPressScale]);

  const handlePressOut = useCallback(() => {
    ctaPressScale.value = withTiming(1, {
      duration: 140, easing: Easing.out(Easing.quad),
    });
  }, [ctaPressScale]);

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
      <View style={[
        styles.content,
        {
          paddingTop: topSafePadding,
          paddingBottom: bottomSafePadding,
          paddingLeft: horizontalMargin + Math.max(insets.left, 0),
          paddingRight: horizontalMargin + Math.max(insets.right, 0),
        },
      ]}>
        <View style={[styles.brandBlock, isCompactHeight && styles.brandBlockCompact]}>
          <Animated.Text
            testID="opening-brand-title"
            accessibilityRole="header"
            style={[styles.brandTitle, { fontSize: titleFontSize }, titleAnimatedStyle]}
          >
            MEEi
          </Animated.Text>
          <Animated.View style={[styles.accentRule, titleAnimatedStyle]} />
          <Animated.Text testID="opening-tagline" style={[styles.taglineText, taglineAnimatedStyle]}>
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
            {busy ? (
              <View style={styles.buttonInnerRow} testID="gmail-signin-loading">
                <ActivityIndicator size="small" color="#38BDF8" />
                <Text style={styles.gmailButtonLabel} numberOfLines={1}>Gmail</Text>
              </View>
            ) : (
              <View style={styles.buttonInnerRow}>
                <GmailEnvelopeIcon size={22} testID="gmail-signin-icon" />
                <Text style={styles.gmailButtonLabel} numberOfLines={1}>Gmail</Text>
              </View>
            )}
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', backgroundColor: '#050914' },
  content: {
    flex: 1, width: '100%', justifyContent: 'space-between', alignItems: 'center',
  },
  brandBlock: {
    flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingBottom: 24,
  },
  brandBlockCompact: { paddingBottom: 12 },
  brandTitle: {
    color: '#F8FAFC', fontWeight: '800', letterSpacing: 1.6, textAlign: 'center',
  },
  accentRule: {
    width: 44, height: 3, borderRadius: 2, backgroundColor: '#38BDF8',
    marginTop: 12, marginBottom: 14,
  },
  taglineText: {
    color: '#CBD5E1', fontSize: 15, fontWeight: '500', letterSpacing: 0.4,
    textAlign: 'center', maxWidth: 320,
  },
  actionBlock: { width: '100%', maxWidth: 360, alignItems: 'center', gap: 12 },
  errorBanner: {
    width: '100%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
    backgroundColor: 'rgba(127, 29, 29, 0.35)', borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
  },
  errorText: {
    color: '#FECACA', fontSize: 13, lineHeight: 18, textAlign: 'center', fontWeight: '500',
  },
  gmailButton: {
    width: '100%', minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 20,
    borderRadius: MIN_TOUCH_TARGET / 2, backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1, borderColor: 'rgba(125, 211, 252, 0.28)',
    alignItems: 'center', justifyContent: 'center',
  },
  gmailButtonPressed: {
    backgroundColor: 'rgba(23, 37, 64, 0.96)', borderColor: 'rgba(56, 189, 248, 0.5)',
  },
  gmailButtonDisabled: { opacity: 0.72 },
  buttonInnerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  gmailButtonLabel: {
    color: '#F8FAFC', fontSize: 15.5, fontWeight: '700', letterSpacing: 0.3,
  },
});
