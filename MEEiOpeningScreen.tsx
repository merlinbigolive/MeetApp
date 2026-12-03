import React from 'react';
import {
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
  bgPrimary: '#4B26F5',
  bgGlow: '#6E4CFF',
  meeWhite: '#FFFFFF',
  adaptiveI: '#9F88FF',
  adaptiveIDot: '#C5B6FF',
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
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = height < 700;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bgPrimary} />
      <View
        pointerEvents="none"
        style={[
          styles.ambientGlow,
          {
            top: height * 0.18,
            width: Math.min(width * 0.72, 300),
            height: Math.min(width * 0.72, 300),
            borderRadius: Math.min(width * 0.72, 300) / 2,
          },
        ]}
      />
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
            <View style={styles.logoRow}>
              <Text style={styles.logoMee}>MEE</Text>
              <View style={styles.adaptiveIColumn}>
                <View style={styles.adaptiveIDot} />
                <View style={styles.adaptiveIStem} />
              </View>
            </View>
            <Text style={styles.tagline}>Social  •  Live  •  Gossip  •  Fun</Text>
            <View style={[styles.loginButtonWrapper, { marginTop: compact ? 16 : 22 }]}>
              <Pressable
                onPress={onContinueWithGmail}
                disabled={!onContinueWithGmail || isSigningIn}
                style={[
                  styles.gmailButton,
                  (!onContinueWithGmail || isSigningIn) && styles.gmailButtonDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Gmail"
              >
                <Svg width={24} height={24} viewBox="0 0 48 48" style={{ marginRight: 12 }}>
                  <Path fill="#4285F4" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5v23a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                  <Path fill="#EA4335" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5L24 27.2z" />
                  <Path fill="#34A853" d="M41.9 11.2 27 23.5l14.9 12z" />
                  <Path fill="#FBBC04" d="M6.1 11.2 21 23.5 6.1 35.5z" />
                  <Path fill="#C5221F" d="M6 35.5 21 23.5l3 2.5 3-2.5 15 12a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                </Svg>
                <Text style={styles.gmailButtonText}>
                  {isSigningIn ? 'Connecting to Google…' : 'Gmail'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bgPrimary },
  ambientGlow: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: THEME.bgGlow,
    opacity: 0.4,
  },
  safeArea: { flex: 1, zIndex: 2, paddingHorizontal: 26 },
  centerStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  brandBlock: { width: '100%', alignItems: 'center' },
  logoRow: { flexDirection: 'row', alignItems: 'flex-end' },
  logoMee: {
    fontSize: 54,
    fontWeight: '900',
    color: THEME.meeWhite,
    letterSpacing: -1.5,
    lineHeight: 60,
  },
  adaptiveIColumn: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginLeft: 4,
    marginBottom: 9,
  },
  adaptiveIDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
    backgroundColor: THEME.adaptiveIDot,
    marginBottom: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  adaptiveIStem: {
    width: 11,
    height: 28,
    borderRadius: 5.5,
    backgroundColor: THEME.adaptiveI,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  tagline: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '600',
    color: THEME.taglineColor,
    letterSpacing: 0.4,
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
