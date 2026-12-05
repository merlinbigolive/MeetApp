import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GmailEnvelopeIcon } from './GmailEnvelopeIcon';
import {
  DEFAULT_OPENING_TAGLINE,
  DEFAULT_SAFE_AUTH_ERROR_MESSAGE,
  sanitizeOpeningTagline,
  sanitizeSafeAuthErrorMessage,
} from '../../types/opening';
import type { OpeningScreenProps } from '../../types/opening';
import { DEMO_MEEI_CHOREOGRAPHY as C } from '../../data/demoMotionChoreography';

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  tagline = DEFAULT_OPENING_TAGLINE,
  isAuthenticating = false,
  authErrorMessage = null,
  onPressGmailSignIn,
  onClearAuthError,
}) => {
  const insets = useSafeAreaInsets();
  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(18)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;
  const buttonY = useRef(new Animated.Value(16)).current;
  const buttonScale = useRef(new Animated.Value(0.96)).current;
  const entrance = useRef<Animated.CompositeAnimation | null>(null);

  const resolvedTagline = useMemo(
    () => sanitizeOpeningTagline(tagline, DEFAULT_OPENING_TAGLINE),
    [tagline]
  );
  const externalError = sanitizeSafeAuthErrorMessage(authErrorMessage);
  const visibleError = externalError ?? localError;
  const busy = Boolean(isAuthenticating || localLoading);

  useEffect(() => {
    entrance.current?.stop();
    titleOpacity.setValue(0);
    titleY.setValue(18);
    taglineOpacity.setValue(0);
    buttonOpacity.setValue(0);
    buttonY.setValue(16);
    buttonScale.setValue(0.96);

    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleY, {
          toValue: 0,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(buttonOpacity, {
          toValue: 1,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(buttonY, {
          toValue: 0,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(buttonScale, {
          toValue: 1,
          friction: 7,
          tension: 75,
          useNativeDriver: true,
        }),
      ]),
    ]);
    entrance.current = sequence;
    sequence.start();
    return () => {
      sequence.stop();
    };
  }, [titleOpacity, titleY, taglineOpacity, buttonOpacity, buttonY, buttonScale]);

  useEffect(() => {
    if (isAuthenticating) setLocalError(null);
  }, [isAuthenticating]);

  const handleGmailPress = useCallback(async () => {
    if (busy) return;
    setLocalError(null);
    onClearAuthError?.();
    if (typeof onPressGmailSignIn !== 'function') {
      setLocalError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
      return;
    }
    setLocalLoading(true);
    try {
      const result = await onPressGmailSignIn();
      if (result && result.success === false) {
        setLocalError(
          sanitizeSafeAuthErrorMessage(result.errorMessage) ??
            DEFAULT_SAFE_AUTH_ERROR_MESSAGE
        );
      }
    } catch {
      setLocalError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
    } finally {
      setLocalLoading(false);
    }
  }, [busy, onClearAuthError, onPressGmailSignIn]);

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

  return (
    <View style={styles.root} testID="opening-screen">
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <Image
        source={{ uri: C.moments[0].imageUrl }}
        style={StyleSheet.absoluteFillObject}
        resizeMode="cover"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <LinearGradient
        colors={['rgba(18,14,12,0.55)', 'rgba(18,14,12,0.82)', C.darkEspressoBg]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + 24,
            paddingBottom: Math.max(insets.bottom + 28, 40),
          },
        ]}
      >
        <View style={styles.brandBlock}>
          <Animated.Text
            testID="opening-brand-title"
            accessibilityRole="header"
            style={[
              styles.brandTitle,
              { opacity: titleOpacity, transform: [{ translateY: titleY }] },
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
              transform: [{ translateY: buttonY }, { scale: buttonScale }],
            },
          ]}
        >
          {visibleError !== null && (
            <View
              testID="opening-auth-error"
              style={styles.errorBanner}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Text style={styles.errorText}>{visibleError}</Text>
            </View>
          )}
          <Pressable
            testID="gmail-signin-button"
            accessibilityRole="button"
            accessibilityLabel="Gmail"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={handleGmailPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={({ pressed }) => [
              styles.gmailButton,
              pressed && !busy && styles.gmailButtonPressed,
              busy && styles.gmailButtonDisabled,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color="#120E0C" />
            ) : (
              <GmailEnvelopeIcon size={22} testID="gmail-signin-icon" />
            )}
            <Text style={styles.gmailButtonText}>
              {busy ? 'Connecting…' : 'Gmail'}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#120E0C',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  brandBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 54,
    fontWeight: '900',
    letterSpacing: 2.5,
    textAlign: 'center',
  },
  tagline: {
    marginTop: 16,
    color: '#E6DDD6',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  bottomBlock: {
    width: '100%',
    gap: 12,
  },
  gmailButton: {
    minHeight: 54,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 999,
    backgroundColor: '#F5EFEA',
  },
  gmailButtonPressed: {
    opacity: 0.86,
  },
  gmailButtonDisabled: {
    opacity: 0.72,
  },
  gmailButtonText: {
    color: '#120E0C',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  errorBanner: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(127,29,29,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.45)',
  },
  errorText: {
    color: '#FECACA',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '500',
  },
});
