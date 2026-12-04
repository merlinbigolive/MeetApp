import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DEFAULT_OPENING_TAGLINE,
  DEFAULT_SAFE_AUTH_ERROR_MESSAGE,
  sanitizeOpeningTagline,
  sanitizeSafeAuthErrorMessage,
} from '../../types/opening';
import type { OpeningScreenProps } from '../../types/opening';

const WHITE = '#FFFFFF';
const ROYAL_BLUE = '#1D4ED8';
const ROYAL_BLUE_DARK = '#1E40AF';

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  tagline = DEFAULT_OPENING_TAGLINE,
  isAuthenticating = false,
  authErrorMessage = null,
  onPressGmailSignIn,
  onClearAuthError,
}) => {
  const [localAuthLoading, setLocalAuthLoading] = useState(false);
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);

  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandTranslateY = useRef(new Animated.Value(18)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;
  const buttonTranslateY = useRef(new Animated.Value(16)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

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

  useEffect(() => {
    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.timing(brandOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(brandTranslateY, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(buttonOpacity, {
          toValue: 1,
          duration: 350,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(buttonTranslateY, {
          toValue: 0,
          duration: 350,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    entrance.start();
    return () => entrance.stop();
  }, [
    brandOpacity,
    brandTranslateY,
    taglineOpacity,
    buttonOpacity,
    buttonTranslateY,
  ]);

  useEffect(() => {
    if (isAuthenticating) setLocalAuthError(null);
  }, [isAuthenticating]);

  const handlePressIn = useCallback(() => {
    if (busy) return;
    Animated.spring(buttonScale, {
      toValue: 0.97,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();
  }, [busy, buttonScale]);

  const handlePressOut = useCallback(() => {
    Animated.spring(buttonScale, {
      toValue: 1,
      friction: 7,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [buttonScale]);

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

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}
    >
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />

      <View style={styles.container} testID="opening-screen">
        <View style={styles.centerBlock}>
          <Animated.Text
            testID="opening-brand-title"
            accessibilityRole="header"
            style={[
              styles.brandTitle,
              {
                opacity: brandOpacity,
                transform: [{ translateY: brandTranslateY }],
              },
            ]}
          >
            MEEi
          </Animated.Text>

          <Animated.Text
            testID="opening-tagline"
            style={[styles.tagline, { opacity: taglineOpacity }]}
          >
            {resolvedTagline}
          </Animated.Text>
        </View>

        <Animated.View
          style={[
            styles.bottomBlock,
            {
              opacity: buttonOpacity,
              transform: [
                { translateY: buttonTranslateY },
                { scale: buttonScale },
              ],
            },
          ]}
        >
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
            disabled={busy}
            onPress={handleGmailPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            accessibilityRole="button"
            accessibilityLabel="Continue With Gmail"
            accessibilityState={{ disabled: busy, busy }}
            style={({ pressed }) => [
              styles.gmailButton,
              pressed && !busy && styles.gmailButtonPressed,
              busy && styles.gmailButtonDisabled,
            ]}
          >
            {busy && <ActivityIndicator size="small" color={WHITE} />}
            <Text style={styles.gmailButtonText}>Continue With Gmail</Text>
          </Pressable>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: WHITE,
  },
  container: {
    flex: 1,
    backgroundColor: WHITE,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 28,
  },
  centerBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 54,
    fontWeight: '900',
    letterSpacing: 2.5,
    color: ROYAL_BLUE,
    textAlign: 'center',
  },
  tagline: {
    marginTop: 18,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: ROYAL_BLUE_DARK,
    textAlign: 'center',
  },
  bottomBlock: {
    width: '100%',
    gap: 12,
  },
  errorBanner: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    color: '#991B1B',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '500',
  },
  gmailButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ROYAL_BLUE,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    gap: 10,
    shadowColor: ROYAL_BLUE_DARK,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 5,
  },
  gmailButtonPressed: {
    backgroundColor: ROYAL_BLUE_DARK,
  },
  gmailButtonDisabled: {
    opacity: 0.7,
  },
  gmailButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: WHITE,
    letterSpacing: 0.3,
  },
});
