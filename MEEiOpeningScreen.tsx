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
import Svg, { Circle, Ellipse, Path, G } from 'react-native-svg';

const THEME = {
  bgPrimary: '#4B26F5',
  bgGlow: '#6E4CFF',
  meeWhite: '#FFFFFF',
  adaptiveI: '#9F88FF',
  adaptiveIDot: '#C5B6FF',
  taglineColor: 'rgba(255, 255, 255, 0.88)',
  persianCream: '#FFF7EA',
  persianCreamShade: '#EFE2CE',
  persianInnerEar: '#F7C6D0',
  persianCheekBlush: '#F5B8C6',
  persianWhisker: '#CBB9A0',
  blueEyeIris: '#3B82F6',
  blueEyeDeep: '#1D4ED8',
  blueEyePupil: '#0F172A',
  tinyPinkNose: '#FF7AA2',
  tinyPinkNoseHighlight: '#FFA8C2',
  tonguePink: '#FF8FA8',
  buttonBg: '#FFFFFF',
  buttonText: '#141124',
};

export interface MEEiOpeningScreenProps {
  onContinueWithGmail?: () => void;
  isSigningIn?: boolean;
}

export function useMEEiOpeningAnimations() {
  const naughtyPhase = useRef(new Animated.Value(0)).current;
  const morphProgress = useRef(new Animated.Value(0)).current;
  const uiReveal = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const leftEyeScaleY = useRef(new Animated.Value(1)).current;
  const rightEyeScaleY = useRef(new Animated.Value(1)).current;
  const headTiltAnim = useRef(new Animated.Value(0)).current;
  const pawSwipeAnim = useRef(new Animated.Value(0)).current;
  const blepAnim = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;
  const idleLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const introRef = useRef<Animated.CompositeAnimation | null>(null);
  const blinkRef = useRef<Animated.CompositeAnimation | null>(null);

  const runNaughtyIntro = () => {
    introRef.current?.stop();
    naughtyPhase.setValue(0);
    morphProgress.setValue(0);
    uiReveal.setValue(0);
    leftEyeScaleY.setValue(1);
    rightEyeScaleY.setValue(1);
    headTiltAnim.setValue(0);
    pawSwipeAnim.setValue(0);
    blepAnim.setValue(0);
    buttonScale.setValue(1);

    const intro = Animated.sequence([
      Animated.timing(naughtyPhase, { toValue: 0.25, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(240),
      Animated.timing(naughtyPhase, { toValue: 0.5, duration: 420, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.delay(220),
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pawSwipeAnim, { toValue: 1, duration: 240, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
          Animated.timing(pawSwipeAnim, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(headTiltAnim, { toValue: 1, duration: 220, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(headTiltAnim, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(rightEyeScaleY, { toValue: 0.08, duration: 90, useNativeDriver: true }),
          Animated.delay(240),
          Animated.timing(rightEyeScaleY, { toValue: 1, duration: 110, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(80),
          Animated.spring(blepAnim, { toValue: 1, tension: 140, friction: 7, useNativeDriver: true }),
          Animated.delay(260),
          Animated.timing(blepAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
        ]),
      ]),
      Animated.delay(180),
      Animated.spring(morphProgress, { toValue: 1, tension: 46, friction: 8, useNativeDriver: true }),
      Animated.timing(uiReveal, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    introRef.current = intro;
    intro.start();
  };

  useEffect(() => {
    runNaughtyIntro();
    const idle = Animated.loop(Animated.sequence([
      Animated.timing(floatAnim, { toValue: -6, duration: 1650, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(floatAnim, { toValue: 0, duration: 1650, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    idleLoopRef.current = idle;
    idle.start();

    const blinkTimer = setInterval(() => {
      blinkRef.current?.stop();
      const blink = Animated.sequence([
        Animated.parallel([
          Animated.timing(leftEyeScaleY, { toValue: 0.08, duration: 90, useNativeDriver: true }),
          Animated.timing(rightEyeScaleY, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(leftEyeScaleY, { toValue: 1, duration: 110, useNativeDriver: true }),
          Animated.timing(rightEyeScaleY, { toValue: 1, duration: 110, useNativeDriver: true }),
        ]),
      ]);
      blinkRef.current = blink;
      blink.start();
    }, 3200);

    return () => {
      clearInterval(blinkTimer);
      introRef.current?.stop();
      idleLoopRef.current?.stop();
      blinkRef.current?.stop();
      introRef.current = null;
      idleLoopRef.current = null;
      blinkRef.current = null;
    };
  }, []);

  return {
    runNaughtyIntro,
    floatAnim,
    leftEyeScaleY,
    rightEyeScaleY,
    blepAnim,
    buttonScale,
    pawSwipeAnim,
    pupilShiftX: naughtyPhase.interpolate({ inputRange: [0, 0.25, 0.5, 1], outputRange: [0, -7, 7, 0] }),
    pupilShiftY: naughtyPhase.interpolate({ inputRange: [0, 0.25, 0.5, 1], outputRange: [0, -2, 2, 0] }),
    pawTranslateX: pawSwipeAnim.interpolate({ inputRange: [0, 1], outputRange: [38, -14] }),
    pawTranslateY: pawSwipeAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 6] }),
    pawRotate: pawSwipeAnim.interpolate({ inputRange: [0, 1], outputRange: ['20deg', '-28deg'] }),
    headRotate: headTiltAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-9deg'] }),
    blepScale: blepAnim.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }),
    blepTranslateY: blepAnim.interpolate({ inputRange: [0, 1], outputRange: [-3, 2] }),
    fullScreenScale: morphProgress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.001] }),
    fullScreenOpacity: morphProgress.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 0.3, 0] }),
    catTranslateY: morphProgress.interpolate({ inputRange: [0, 1], outputRange: [22, -16] }),
    catScale: morphProgress.interpolate({ inputRange: [0, 1], outputRange: [1.35, 0.96] }),
    persianFurDetailsOpacity: morphProgress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.75, 1] }),
    brandOpacity: uiReveal.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    brandTranslateY: uiReveal.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }),
    buttonOpacity: uiReveal.interpolate({ inputRange: [0.25, 1], outputRange: [0, 1] }),
    buttonTranslateY: uiReveal.interpolate({ inputRange: [0.25, 1], outputRange: [20, 0] }),
  };
}

type OpeningAnimations = ReturnType<typeof useMEEiOpeningAnimations>;

interface PersianCatMascotProps {
  anim: OpeningAnimations;
  onReplay: () => void;
}

export function PersianCatMascot({ anim, onReplay }: PersianCatMascotProps) {
  return (
    <Pressable onPress={onReplay} accessibilityRole="button" accessibilityLabel="Replay naughty Persian cat intro">
      <Animated.View style={[styles.catContainer, { transform: [
        { translateY: Animated.add(anim.catTranslateY, anim.floatAnim) },
        { scale: anim.catScale },
        { rotate: anim.headRotate },
      ] }]}>
        <Animated.View style={[styles.svgLayer, { opacity: anim.persianFurDetailsOpacity }]}>
          <Svg width={200} height={200} viewBox="0 0 200 200">
            <Path d="M 148 142 C 178 134, 184 96, 162 84 C 150 78, 142 90, 152 100 C 160 108, 156 124, 140 130 Z" fill={THEME.persianCreamShade} />
            <Path d="M 48 76 L 40 36 C 39 30, 46 27, 51 31 L 78 52 Z" fill={THEME.persianCream} />
            <Path d="M 51 69 L 46 41 L 70 56 Z" fill={THEME.persianInnerEar} />
            <Path d="M 152 76 L 160 36 C 161 30, 154 27, 149 31 L 122 52 Z" fill={THEME.persianCream} />
            <Path d="M 149 69 L 154 41 L 130 56 Z" fill={THEME.persianInnerEar} />
            <Ellipse cx="100" cy="108" rx="66" ry="56" fill={THEME.persianCream} />
            <Ellipse cx="100" cy="144" rx="52" ry="24" fill={THEME.persianCreamShade} />
            <Ellipse cx="54" cy="116" rx="11" ry="6.5" fill={THEME.persianCheekBlush} opacity={0.75} />
            <Ellipse cx="146" cy="116" rx="11" ry="6.5" fill={THEME.persianCheekBlush} opacity={0.75} />
            <G stroke={THEME.persianWhisker} strokeWidth="2.4" strokeLinecap="round">
              <Path d="M 40 105 L 16 100" /><Path d="M 40 113 L 15 115" />
              <Path d="M 160 105 L 184 100" /><Path d="M 160 113 L 185 115" />
            </G>
          </Svg>
        </Animated.View>
        <Animated.View style={{ opacity: anim.persianFurDetailsOpacity }}>
        <View style={styles.faceFeatures}>
          <View style={styles.eyesRow}>
            {[anim.leftEyeScaleY, anim.rightEyeScaleY].map((eyeScale, index) => (
              <Animated.View key={index} style={[styles.bigBlueEye, { transform: [{ scaleY: eyeScale }] }]}>
                <View style={styles.blueIris}>
                  <Animated.View style={[styles.darkPupil, { transform: [
                    { translateX: anim.pupilShiftX }, { translateY: anim.pupilShiftY },
                  ] }]}>
                    <View style={styles.eyeCatchlightBig} /><View style={styles.eyeCatchlightSmall} />
                  </Animated.View>
                </View>
              </Animated.View>
            ))}
          </View>
          <View style={styles.noseMouthStack}>
            <Svg width={48} height={26} viewBox="0 0 48 26">
              <Ellipse cx="24" cy="7" rx="5.5" ry="4" fill={THEME.tinyPinkNose} />
              <Circle cx="22.3" cy="5.8" r="1.5" fill={THEME.tinyPinkNoseHighlight} />
              <Path d="M 17 14.5 Q 20.5 19.5 24 14 Q 27.5 19.5 31 14.5" fill="none" stroke="#4A3F35" strokeWidth="2.4" strokeLinecap="round" />
            </Svg>
            <Animated.View style={[styles.tongueBlep, { opacity: anim.blepAnim, transform: [
              { translateY: anim.blepTranslateY }, { scale: anim.blepScale },
            ] }]} />
          </View>
        </View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.naughtyPaw, { opacity: anim.pawSwipeAnim, transform: [
          { translateX: anim.pawTranslateX }, { translateY: anim.pawTranslateY }, { rotate: anim.pawRotate },
        ] }]}>
          <View style={styles.pawPadMain} />
          <View style={styles.toeBeansRow}><View style={styles.toeBean} /><View style={styles.toeBean} /><View style={styles.toeBean} /></View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export default function MEEiOpeningScreen({ onContinueWithGmail, isSigningIn = false }: MEEiOpeningScreenProps) {
  const anim = useMEEiOpeningAnimations();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = height < 700;
  const onPressIn = () => Animated.spring(anim.buttonScale, { toValue: 0.97, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(anim.buttonScale, { toValue: 1, useNativeDriver: true }).start();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bgPrimary} />
      <View pointerEvents="none" style={[styles.ambientGlow, { top: height * 0.18, width: Math.min(width * 0.72, 300), height: Math.min(width * 0.72, 300), borderRadius: Math.min(width * 0.72, 300) / 2 }]} />
      <Animated.View pointerEvents="none" style={[styles.fullScreenCreamOverlay, { opacity: anim.fullScreenOpacity, transform: [{ scale: anim.fullScreenScale }] }]}>
        <Animated.View style={[styles.fullScreenFace, { width: width * 0.92, height: height * 0.72, transform: [{ rotate: anim.headRotate }] }]}>
          <View style={styles.fullScreenEyesRow}>
            {[anim.leftEyeScaleY, anim.rightEyeScaleY].map((eyeScale, index) => (
              <Animated.View key={index} style={[styles.fullScreenEye, { transform: [{ scaleY: eyeScale }] }]}>
                <View style={styles.fullScreenIris}>
                  <Animated.View style={[styles.fullScreenPupil, { transform: [
                    { translateX: anim.pupilShiftX }, { translateY: anim.pupilShiftY },
                  ] }]}>
                    <View style={styles.fullScreenCatchlight} />
                    <View style={styles.fullScreenCatchlightSmall} />
                  </Animated.View>
                </View>
              </Animated.View>
            ))}
          </View>
          <Svg width={82} height={54} viewBox="0 0 82 54">
            <Ellipse cx="41" cy="12" rx="8" ry="6" fill={THEME.tinyPinkNose} />
            <Circle cx="38.5" cy="9.5" r="2" fill={THEME.tinyPinkNoseHighlight} />
            <Path d="M 31 25 Q 36 34 41 25 Q 46 34 51 25" fill="none" stroke="#4A3F35" strokeWidth="3.2" strokeLinecap="round" />
          </Svg>
          <Animated.View style={[styles.fullScreenTongue, { opacity: anim.blepAnim, transform: [
            { translateY: anim.blepTranslateY }, { scale: anim.blepScale },
          ] }]} />
        </Animated.View>
        <Animated.View style={[styles.fullScreenPaw, { right: width * 0.16, top: height * 0.54, opacity: anim.pawSwipeAnim, transform: [
          { translateX: anim.pawTranslateX }, { translateY: anim.pawTranslateY }, { rotate: anim.pawRotate },
        ] }]}>
          <View style={styles.pawPadMain} />
          <View style={styles.toeBeansRow}><View style={styles.toeBean} /><View style={styles.toeBean} /><View style={styles.toeBean} /></View>
        </Animated.View>
      </Animated.View>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={[styles.centerStage, { paddingTop: Math.max(8, insets.top * 0.05), paddingBottom: Math.max(8, insets.bottom * 0.05), gap: compact ? 8 : 14 }]}>
          <View style={{ transform: [{ scale: compact ? 0.82 : 1 }] }}>
            <PersianCatMascot anim={anim} onReplay={anim.runNaughtyIntro} />
          </View>
          <Animated.View style={[styles.brandBlock, { opacity: anim.brandOpacity, transform: [{ translateY: anim.brandTranslateY }], marginTop: compact ? -20 : -6 }]}>
            <View style={styles.logoRow}>
              <Text style={styles.logoMee}>MEE</Text>
              <View style={styles.adaptiveIColumn}><View style={styles.adaptiveIDot} /><View style={styles.adaptiveIStem} /></View>
            </View>
            <Text style={styles.tagline}>Gossip, Bitching, Fun</Text>
            <Animated.View style={[styles.loginButtonWrapper, { opacity: anim.buttonOpacity, transform: [
              { translateY: anim.buttonTranslateY }, { scale: anim.buttonScale },
            ], marginTop: compact ? 16 : 22 }]}>
              <Pressable onPress={onContinueWithGmail} onPressIn={onPressIn} onPressOut={onPressOut}
                disabled={!onContinueWithGmail || isSigningIn} style={[styles.gmailButton, (!onContinueWithGmail || isSigningIn) && { opacity: 0.78 }]}
                accessibilityRole="button" accessibilityLabel="Continue with Gmail">
                <Svg width={22} height={22} viewBox="0 0 24 24" style={{ marginRight: 12 }}>
                  <Path d="M2 6.5V18c0 1.1.9 2 2 2h2V10.2l6 4.5 6-4.5V20h2c1.1 0 2-.9 2-2V6.5c0-1.4-1.6-2.2-2.7-1.3L12 10.7 4.7 5.2C3.6 4.3 2 5.1 2 6.5z" fill="#EA4335" />
                  <Path d="M2 6.5V18c0 1.1.9 2 2 2h2V10.2L2 7.2V6.5z" fill="#4285F4" />
                  <Path d="M22 6.5V18c0 1.1-.9 2-2 2h-2V10.2l4-3V6.5z" fill="#34A853" />
                  <Path d="M18 10.2l4-3V6.5c0-1.4-1.6-2.2-2.7-1.3L18 6.2v4z" fill="#FBBC05" />
                </Svg>
                <Text style={styles.gmailButtonText}>{isSigningIn ? 'Connecting to Google…' : 'Continue with Gmail'}</Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bgPrimary },
  ambientGlow: { position: 'absolute', alignSelf: 'center', backgroundColor: THEME.bgGlow, opacity: 0.4 },
  fullScreenCreamOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: THEME.persianCream, borderRadius: 48, zIndex: 1, alignItems: 'center', justifyContent: 'center' },
  fullScreenFace: { alignItems: 'center', justifyContent: 'center' },
  fullScreenEyesRow: { flexDirection: 'row', alignItems: 'center', gap: 42, marginBottom: 12 },
  fullScreenEye: { width: 84, height: 84, borderRadius: 42, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#1E3A8A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 7, elevation: 3 },
  fullScreenIris: { width: 66, height: 66, borderRadius: 33, backgroundColor: THEME.blueEyeIris, borderWidth: 3, borderColor: THEME.blueEyeDeep, alignItems: 'center', justifyContent: 'center' },
  fullScreenPupil: { width: 36, height: 36, borderRadius: 18, backgroundColor: THEME.blueEyePupil, position: 'relative' },
  fullScreenCatchlight: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF', position: 'absolute', top: 5, right: 5 },
  fullScreenCatchlightSmall: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#FFFFFF', position: 'absolute', bottom: 6, left: 6 },
  fullScreenTongue: { width: 16, height: 16, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, backgroundColor: THEME.tonguePink, marginTop: -15 },
  fullScreenPaw: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: THEME.persianCream, borderWidth: 2, borderColor: THEME.persianCreamShade, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 6, elevation: 5 },
  safeArea: { flex: 1, zIndex: 2, paddingHorizontal: 26 },
  centerStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  catContainer: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  svgLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  faceFeatures: { alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  eyesRow: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  bigBlueEye: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#1E3A8A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.16, shadowRadius: 4, elevation: 2 },
  blueIris: { width: 32, height: 32, borderRadius: 16, backgroundColor: THEME.blueEyeIris, borderWidth: 2, borderColor: THEME.blueEyeDeep, alignItems: 'center', justifyContent: 'center' },
  darkPupil: { width: 17, height: 17, borderRadius: 8.5, backgroundColor: THEME.blueEyePupil, position: 'relative' },
  eyeCatchlightBig: { width: 6.5, height: 6.5, borderRadius: 3.25, backgroundColor: '#FFFFFF', position: 'absolute', top: 2, right: 2 },
  eyeCatchlightSmall: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#FFFFFF', position: 'absolute', bottom: 3, left: 3 },
  noseMouthStack: { alignItems: 'center', marginTop: 3 },
  tongueBlep: { width: 9, height: 8, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, backgroundColor: THEME.tonguePink, marginTop: -6 },
  naughtyPaw: { position: 'absolute', right: 24, bottom: 24, width: 44, height: 44, borderRadius: 22, backgroundColor: THEME.persianCream, borderWidth: 1.5, borderColor: THEME.persianCreamShade, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.14, shadowRadius: 5, elevation: 4 },
  pawPadMain: { width: 14, height: 11, borderRadius: 7, backgroundColor: THEME.tinyPinkNose, marginTop: 5 },
  toeBeansRow: { position: 'absolute', top: 8, flexDirection: 'row', gap: 4 },
  toeBean: { width: 5.5, height: 5.5, borderRadius: 2.75, backgroundColor: THEME.tinyPinkNose },
  brandBlock: { width: '100%', alignItems: 'center' },
  logoRow: { flexDirection: 'row', alignItems: 'flex-end' },
  logoMee: { fontSize: 54, fontWeight: '900', color: THEME.meeWhite, letterSpacing: -1.5, lineHeight: 60 },
  adaptiveIColumn: { alignItems: 'center', justifyContent: 'flex-end', marginLeft: 4, marginBottom: 9 },
  adaptiveIDot: { width: 11, height: 11, borderRadius: 5.5, backgroundColor: THEME.adaptiveIDot, marginBottom: 4, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)' },
  adaptiveIStem: { width: 11, height: 28, borderRadius: 5.5, backgroundColor: THEME.adaptiveI, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)' },
  tagline: { marginTop: 8, fontSize: 16, fontWeight: '600', color: THEME.taglineColor, letterSpacing: 0.4 },
  loginButtonWrapper: { width: '100%' },
  gmailButton: { width: '100%', minHeight: 56, borderRadius: 28, backgroundColor: THEME.buttonBg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', shadowColor: '#1E0A85', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.35, shadowRadius: 18, elevation: 8 },
  gmailButtonText: { fontSize: 16.5, fontWeight: '700', color: THEME.buttonText, letterSpacing: 0.2 },
});
