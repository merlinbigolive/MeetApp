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
  onIntroComplete?: () => void;
  isSigningIn?: boolean;
}

export function useMEEiOpeningAnimations(onIntroComplete?: () => void) {
  const introCompleteRef = useRef(onIntroComplete);
  introCompleteRef.current = onIntroComplete;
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
    intro.start(({ finished }) => {
      if (finished) introCompleteRef.current?.();
    });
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
          <Animated.Image
            source={require('./assets/meemu_kitten.webp')}
            resizeMode="contain"
            style={styles.kittenImage}
            accessibilityLabel="Approved MeMu kitten mascot"
          />
        </Animated.View>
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

export default function MEEiOpeningScreen({ onContinueWithGmail, onIntroComplete, isSigningIn = false }: MEEiOpeningScreenProps) {
  const anim = useMEEiOpeningAnimations(onIntroComplete);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = height < 700;
  const onPressIn = () => Animated.spring(anim.buttonScale, { toValue: 0.97, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(anim.buttonScale, { toValue: 1, useNativeDriver: true }).start();

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.bgPrimary} />
      <View pointerEvents="none" style={[styles.ambientGlow, { top: height * 0.18, width: Math.min(width * 0.72, 300), height: Math.min(width * 0.72, 300), borderRadius: Math.min(width * 0.72, 300) / 2 }]} />
      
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
            <Text style={styles.tagline}>Social  •  Live  •  Gossip  •  Fun</Text>
            <Animated.View style={[styles.loginButtonWrapper, { opacity: anim.buttonOpacity, transform: [
              { translateY: anim.buttonTranslateY }, { scale: anim.buttonScale },
            ], marginTop: compact ? 16 : 22 }]}>
              <Pressable onPress={onContinueWithGmail} onPressIn={onPressIn} onPressOut={onPressOut}
                disabled={!onContinueWithGmail || isSigningIn} style={[styles.gmailButton, (!onContinueWithGmail || isSigningIn) && { opacity: 0.78 }]}
                accessibilityRole="button" accessibilityLabel="Continue with Gmail">
                <Svg width={24} height={24} viewBox="0 0 48 48" style={{ marginRight: 12 }}>
                  <Path fill="#4285F4" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5v23a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                  <Path fill="#EA4335" d="M6 12.5A4.5 4.5 0 0 1 10.5 8h1.2L24 18.2 36.3 8h1.2a4.5 4.5 0 0 1 4.5 4.5L24 27.2z" />
                  <Path fill="#34A853" d="M41.9 11.2 27 23.5l14.9 12z" />
                  <Path fill="#FBBC04" d="M6.1 11.2 21 23.5 6.1 35.5z" />
                  <Path fill="#C5221F" d="M6 35.5 21 23.5l3 2.5 3-2.5 15 12a4.5 4.5 0 0 1-4.5 4.5H10.5A4.5 4.5 0 0 1 6 35.5z" />
                </Svg>
                <Text style={styles.gmailButtonText}>{isSigningIn ? 'Connecting to Google…' : 'Continue With GMail'}</Text>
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
  safeArea: { flex: 1, zIndex: 2, paddingHorizontal: 26 },
  centerStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  catContainer: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  kittenImage: { width: 200, height: 200 },
  catImage: { width: 200, height: 200 },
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
