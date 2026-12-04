import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GmailEnvelopeIcon } from '../components/GmailEnvelopeIcon';

export interface OpeningScreenProps {
  onGmailPress: () => void | Promise<void>;
  isAuthenticating?: boolean;
  authError?: string | null;
}

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  onGmailPress,
  isAuthenticating = false,
  authError = null,
}) => {
  const insets = useSafeAreaInsets();

  const ambientPulse = useSharedValue(0);
  const titleProgress = useSharedValue(0);
  const taglineProgress = useSharedValue(0);
  const buttonProgress = useSharedValue(0);
  const buttonPressScale = useSharedValue(1);

  useEffect(() => {
    ambientPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    titleProgress.value = withDelay(140, withTiming(1, {
      duration: 750,
      easing: Easing.out(Easing.cubic),
    }));

    taglineProgress.value = withDelay(380, withTiming(1, {
      duration: 680,
      easing: Easing.out(Easing.cubic),
    }));

    buttonProgress.value = withDelay(620, withTiming(1, {
      duration: 680,
      easing: Easing.out(Easing.cubic),
    }));
  }, [ambientPulse, buttonProgress, taglineProgress, titleProgress]);

  const ambientGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ambientPulse.value, [0, 1], [0.78, 1]),
    transform: [{ scale: interpolate(ambientPulse.value, [0, 1], [0.97, 1.05]) }],
  }));

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleProgress.value,
    transform: [
      { translateY: interpolate(titleProgress.value, [0, 1], [16, 0]) },
      { scale: interpolate(titleProgress.value, [0, 1], [0.94, 1]) },
    ],
  }));

  const taglineAnimatedStyle = useAnimatedStyle(() => ({
    opacity: taglineProgress.value,
    transform: [{ translateY: interpolate(taglineProgress.value, [0, 1], [12, 0]) }],
  }));

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    opacity: buttonProgress.value,
    transform: [
      { translateY: interpolate(buttonProgress.value, [0, 1], [14, 0]) },
      { scale: buttonPressScale.value },
    ],
  }));

  const handlePressIn = () => {
    if (!isAuthenticating) {
      buttonPressScale.value = withTiming(0.965, {
        duration: 110,
        easing: Easing.out(Easing.quad),
      });
    }
  };

  const handlePressOut = () => {
    buttonPressScale.value = withTiming(1, {
      duration: 160,
      easing: Easing.out(Easing.quad),
    });
  };

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      <LinearGradient
        colors={['#040B1A', '#071836', '#0B2859', '#071734', '#030916']}
        locations={[0, 0.25, 0.52, 0.78, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, ambientGlowStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="centerAmbientGlow" cx="50%" cy="44%" rx="48%" ry="34%" fx="50%" fy="44%">
              <Stop offset="0%" stopColor="#38BDF8" stopOpacity="0.26" />
              <Stop offset="42%" stopColor="#2563EB" stopOpacity="0.16" />
              <Stop offset="78%" stopColor="#1D4ED8" stopOpacity="0.05" />
              <Stop offset="100%" stopColor="#040B1A" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="lowerAmbientGlow" cx="50%" cy="76%" rx="55%" ry="28%" fx="50%" fy="76%">
              <Stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.14" />
              <Stop offset="65%" stopColor="#1E40AF" stopOpacity="0.04" />
              <Stop offset="100%" stopColor="#030916" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#centerAmbientGlow)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#lowerAmbientGlow)" />
        </Svg>
      </Animated.View>

      <View style={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 32),
        },
      ]}>
        <View style={styles.centerCluster}>
          <Animated.View style={[styles.titleWrapper, titleAnimatedStyle]}>
            <Text style={styles.brandTitle} accessibilityRole="header">MEEi</Text>
          </Animated.View>

          <Animated.View style={[styles.taglineWrapper, taglineAnimatedStyle]}>
            <Text style={styles.taglineText}>Social, Live, Gossip, Fun</Text>
          </Animated.View>

          <Animated.View style={[styles.ctaWrapper, buttonAnimatedStyle]}>
            <Pressable
              onPress={onGmailPress}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              disabled={isAuthenticating}
              accessibilityRole="button"
              accessibilityLabel="Gmail"
              accessibilityState={{ disabled: isAuthenticating, busy: isAuthenticating }}
              style={({ pressed }) => [
                styles.gmailButton,
                pressed && styles.gmailButtonPressed,
                isAuthenticating && styles.gmailButtonDisabled,
              ]}
            >
              {isAuthenticating ? (
                <ActivityIndicator size="small" color="#1E293B" />
              ) : (
                <>
                  <View style={styles.iconContainer}>
                    <GmailEnvelopeIcon size={22} />
                  </View>
                  <Text style={styles.gmailButtonText}>Gmail</Text>
                </>
              )}
            </Pressable>

            {authError ? (
              <Text style={styles.errorText} accessibilityLiveRegion="polite">
                {authError}
              </Text>
            ) : null}
          </Animated.View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#040B1A' },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  centerCluster: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrapper: { alignItems: 'center', justifyContent: 'center' },
  brandTitle: {
    fontSize: 60,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 3.5,
    textAlign: 'center',
    textShadowColor: 'rgba(56, 189, 248, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 24,
    ...Platform.select({ android: { includeFontPadding: false } }),
  },
  taglineWrapper: { marginTop: 12, alignItems: 'center' },
  taglineText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(224, 242, 254, 0.88)',
    letterSpacing: 1.1,
    textAlign: 'center',
    textShadowColor: 'rgba(14, 165, 233, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  ctaWrapper: { marginTop: 44, width: '100%', alignItems: 'center' },
  gmailButton: {
    width: '100%',
    maxWidth: 270,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.65)',
    ...Platform.select({
      android: { elevation: 10, shadowColor: '#38BDF8' },
      ios: {
        shadowColor: '#38BDF8',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 16,
      },
    }),
  },
  gmailButtonPressed: { backgroundColor: '#F1F5F9' },
  gmailButtonDisabled: { opacity: 0.82 },
  iconContainer: { marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  gmailButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  errorText: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: '500',
    color: '#FCA5A5',
    textAlign: 'center',
    paddingHorizontal: 12,
  },
});
