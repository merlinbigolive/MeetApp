import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

const THEME = {
  // Preserve the Gemini-supplied background colour.
  bgPrimary: '#4B26F5',
  meeWhite: '#FFFFFF',
  taglineColor: 'rgba(255, 255, 255, 0.88)',
  buttonBg: '#FFFFFF',
  buttonText: '#141124',
};

export interface MEEiOpeningScreenProps {
  onContinueWithGmail?: () => void;
  onIntroComplete?: () => void;
  isSigningIn?: boolean;
}

export default function MEEiOpeningScreen({
  onContinueWithGmail,
  isSigningIn = false,
}: MEEiOpeningScreenProps) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = height < 700;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoLift = useRef(new Animated.Value(16)).current;
  const logoFloat = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.94)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineLift = useRef(new Animated.Value(10)).current;
  const buttonOpacity = useRef(new Animated.Value(0)).current;
  const buttonLift = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(logoOpacity, { toValue: 1, duration: 850, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(logoLift, { toValue: 0, duration: 850, easing: Easing.out(Easing.back(1.15)), useNativeDriver: true }),
      Animated.spring(logoScale, { toValue: 1, friction: 6, tension: 55, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(260),
        Animated.parallel([
          Animated.timing(taglineOpacity, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(taglineLift, { toValue: 0, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(760),
        Animated.parallel([
          Animated.timing(buttonOpacity, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(buttonLift, { toValue: 0, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
      ]),
    ]);
    entrance.start();
    const float = Animated.loop(Animated.sequence([
      Animated.timing(logoFloat, { toValue: -3, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(logoFloat, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    float.start();
    return () => {
      entrance.stop();
      float.stop();
    };
  }, [logoOpacity, logoLift, logoFloat, logoScale, taglineOpacity, taglineLift, buttonOpacity, buttonLift]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bgPrimary} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View
          style={[
            styles.centerStage,
            {
              paddingTop: Math.max(8, insets.top * 0.05),
              paddingBottom: Math.max(8, insets.bottom * 0.05),
              gap: compact ? 8 : 14,
            },
          ]}
        >
          <View style={styles.brandBlock}>
            <Animated.Text
              style={[
                styles.logoMee,
                { opacity: logoOpacity, transform: [{ translateY: Animated.add(logoLift, logoFloat) }, { scale: logoScale }] },
              ]}
            >
              MEEi
            </Animated.Text>
            <Animated.Text
              style={[
                styles.tagline,
                { opacity: taglineOpacity, transform: [{ translateY: taglineLift }] },
              ]}
            >
              Social, Live, Gossip, Fun
            </Animated.Text>
            <Animated.View style={[styles.loginButtonWrapper, { marginTop: compact ? 16 : 22, opacity: buttonOpacity, transform: [{ translateY: buttonLift }] }]}>
              <Pressable
                onPress={onContinueWithGmail}
                disabled={!onContinueWithGmail || isSigningIn}
                style={[
                  styles.gmailButton,
                  (!onContinueWithGmail || isSigningIn) && styles.gmailButtonDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Continue With Gmail"
              >
                <Svg width={24} height={24} viewBox="0 0 48 48" style={{ marginRight: 12 }}>
                  <Path fill="#4285F4" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5v23a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                  <Path fill="#EA4335" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5L24 27.2z" />
                  <Path fill="#34A853" d="M41.9 11.2 27 23.5l14.9 12z" />
                  <Path fill="#FBBC04" d="M6.1 11.2 21 23.5 6.1 35.5z" />
                  <Path fill="#C5221F" d="M6 35.5 21 23.5l3 2.5 3-2.5 15 12a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                </Svg>
                <Text style={styles.gmailButtonText}>Continue With Gmail</Text>
              </Pressable>
            </Animated.View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bgPrimary },
  safeArea: { flex: 1, zIndex: 2, paddingHorizontal: 26 },
  centerStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  brandBlock: { width: '100%', alignItems: 'center' },
  logoMee: {
    fontSize: 54,
    fontWeight: '900',
    color: THEME.meeWhite,
    letterSpacing: -1.5,
    lineHeight: 60,
  },
  tagline: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '600',
    color: THEME.taglineColor,
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  loginButtonWrapper: { width: '100%' },
  gmailButton: {
    width: '100%',
    minHeight: 56,
    borderRadius: 28,
    backgroundColor: THEME.buttonBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E0A85',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  gmailButtonDisabled: { opacity: 0.78 },
  gmailButtonText: {
    fontSize: 16.5,
    fontWeight: '700',
    color: THEME.buttonText,
    letterSpacing: 0.2,
  },
});
