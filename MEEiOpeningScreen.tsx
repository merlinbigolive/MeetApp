import React, { useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const COLORS = {
  background: '#1DA1F2',
  gradientBottom: '#0A66C2',
  white: '#FFFFFF',
  buttonText: '#172033',
  disabled: '#E8F1FF',
};

export interface MEEiOpeningScreenProps {
  onContinueWithGmail?: () => void;
  onIntroComplete?: () => void;
  isSigningIn?: boolean;
}

export default function MEEiOpeningScreen({
  onContinueWithGmail,
  onIntroComplete,
  isSigningIn = false,
}: MEEiOpeningScreenProps) {
  const { width, height } = useWindowDimensions();
  const compact = height < 650 || width < 340;

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(16)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslateY = useRef(new Animated.Value(12)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;
  const buttonTranslateY = useRef(new Animated.Value(14)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;
  const onIntroCompleteRef = useRef(onIntroComplete);
  onIntroCompleteRef.current = onIntroComplete;

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    const intro = Animated.sequence([
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 480,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 480,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(100),
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 380,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(taglineTranslateY, {
          toValue: 0,
          duration: 380,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(120),
      Animated.parallel([
        Animated.timing(buttonOpacity, {
          toValue: 1,
          duration: 420,
          easing: ease,
          useNativeDriver: true,
        }),
        Animated.timing(buttonTranslateY, {
          toValue: 0,
          duration: 420,
          easing: ease,
          useNativeDriver: true,
        }),
      ]),
    ]);

    intro.start(({ finished }) => {
      if (finished) onIntroCompleteRef.current?.();
    });

    return () => intro.stop();
  }, [
    titleOpacity,
    titleTranslateY,
    taglineOpacity,
    taglineTranslateY,
    buttonOpacity,
    buttonTranslateY,
  ]);

  const handlePressIn = useCallback(() => {
    if (!isSigningIn) {
      Animated.spring(buttonScale, {
        toValue: 0.98,
        speed: 28,
        bounciness: 2,
        useNativeDriver: true,
      }).start();
    }
  }, [buttonScale, isSigningIn]);

  const handlePressOut = useCallback(() => {
    Animated.spring(buttonScale, {
      toValue: 1,
      speed: 24,
      bounciness: 3,
      useNativeDriver: true,
    }).start();
  }, [buttonScale]);

  const handleGmailPress = useCallback(() => {
    if (!isSigningIn) onContinueWithGmail?.();
  }, [isSigningIn, onContinueWithGmail]);

  return (
    <View style={styles.root} testID="meei-opening-screen">
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFillObject}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id="meeiOpeningBackground" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={COLORS.background} />
            <Stop offset="1" stopColor={COLORS.gradientBottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#meeiOpeningBackground)" />
      </Svg>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Animated.Text
            testID="meei-opening-title"
            accessibilityRole="header"
            style={[
              styles.title,
              { fontSize: compact ? 52 : 64 },
              { opacity: titleOpacity, transform: [{ translateY: titleTranslateY }] },
            ]}
          >
            MEEi
          </Animated.Text>

          <Animated.Text
            testID="meei-opening-tagline"
            style={[
              styles.tagline,
              { fontSize: compact ? 15 : 17 },
              { opacity: taglineOpacity, transform: [{ translateY: taglineTranslateY }] },
            ]}
          >
            Social, Live, Fun
          </Animated.Text>

          <Animated.View
            style={[
              styles.buttonAnimation,
              {
                opacity: buttonOpacity,
                transform: [
                  { translateY: buttonTranslateY },
                  { scale: buttonScale },
                ],
              },
            ]}
          >
            <Pressable
              testID="meei-continue-with-gmail"
              onPress={handleGmailPress}
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              disabled={!onContinueWithGmail || isSigningIn}
              accessibilityRole="button"
              accessibilityLabel="Continue With Gmail"
              accessibilityState={{ disabled: !onContinueWithGmail || isSigningIn, busy: isSigningIn }}
              style={({ pressed }) => [
                styles.gmailButton,
                compact && styles.gmailButtonCompact,
                pressed && !isSigningIn && styles.gmailButtonPressed,
                (!onContinueWithGmail || isSigningIn) && styles.gmailButtonDisabled,
              ]}
            >
              {isSigningIn ? (
                <ActivityIndicator size="small" color={COLORS.buttonText} />
              ) : (
                <Svg width={27} height={27} viewBox="0 0 48 48" accessibilityElementsHidden>
                  <Path fill="#4285F4" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5v23a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                  <Path fill="#EA4335" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5L24 27.2z" />
                  <Path fill="#34A853" d="M41.9 11.2 27 23.5l14.9 12z" />
                  <Path fill="#FBBC04" d="M6.1 11.2 21 23.5 6.1 35.5z" />
                  <Path fill="#C5221F" d="M6 35.5 21 23.5l3 2.5 3-2.5 15 12a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                </Svg>
              )}
              <Text style={styles.gmailButtonText} numberOfLines={1}>
                {isSigningIn ? 'Connecting to Google…' : 'Continue With Gmail'}
              </Text>
            </Pressable>
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: COLORS.background,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 24,
  },
  content: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.white,
    fontWeight: '900',
    fontFamily: 'serif',
    letterSpacing: 2.8,
    textAlign: 'center',
  },
  tagline: {
    color: COLORS.white,
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
    marginTop: 4,
  },
  buttonAnimation: {
    width: '100%',
    maxWidth: 380,
    marginTop: 14,
  },
  gmailButton: {
    minHeight: 60,
    width: '100%',
    paddingHorizontal: 20,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    shadowColor: '#0B2D78',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  gmailButtonCompact: {
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 14,
    gap: 10,
  },
  gmailButtonPressed: {
    backgroundColor: COLORS.disabled,
  },
  gmailButtonDisabled: {
    opacity: 0.82,
  },
  gmailButtonText: {
    color: COLORS.buttonText,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.1,
    flexShrink: 1,
  },
});
