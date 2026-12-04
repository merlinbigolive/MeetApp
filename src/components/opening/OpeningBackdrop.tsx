import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import type { OpeningBackdropProps } from '../../types/opening';

export const OpeningBackdrop: React.FC<OpeningBackdropProps> = ({
  isActive = true,
}) => {
  const primaryGlowShift = useSharedValue(0);
  const secondaryGlowShift = useSharedValue(0);

  useEffect(() => {
    if (!isActive) {
      cancelAnimation(primaryGlowShift);
      cancelAnimation(secondaryGlowShift);
      primaryGlowShift.value = 0;
      secondaryGlowShift.value = 0;
      return;
    }

    primaryGlowShift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    secondaryGlowShift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4400, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(primaryGlowShift);
      cancelAnimation(secondaryGlowShift);
      primaryGlowShift.value = 0;
      secondaryGlowShift.value = 0;
    };
  }, [isActive, primaryGlowShift, secondaryGlowShift]);

  const primaryOrbStyle = useAnimatedStyle(() => {
    const translateX = (primaryGlowShift.value - 0.5) * 20;
    const translateY = (primaryGlowShift.value - 0.5) * 14;
    const scale = 0.96 + primaryGlowShift.value * 0.08;
    return {
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  const secondaryOrbStyle = useAnimatedStyle(() => {
    const translateX = (0.5 - secondaryGlowShift.value) * 18;
    const translateY = (secondaryGlowShift.value - 0.5) * 16;
    const scale = 0.95 + secondaryGlowShift.value * 0.06;
    return {
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  return (
    <View
      testID="opening-backdrop"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.container}
    >
      {/* Layered dark-navy and blue ambient background */}
      <View style={styles.baseNavyLayer} />
      <View style={styles.midBlueLayer} />
      <View style={styles.lowerAbyssLayer} />

      {/* Subtle sky-blue ambient glow orb */}
      <Animated.View
        testID="opening-primary-glow"
        style={[styles.primaryGlow, primaryOrbStyle]}
      />

      {/* Subtle cobalt/cyan lower glow orb */}
      <Animated.View
        testID="opening-secondary-glow"
        style={[styles.secondaryGlow, secondaryOrbStyle]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#050914',
    overflow: 'hidden',
  },
  baseNavyLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#060D1E',
  },
  midBlueLayer: {
    position: 'absolute',
    top: '18%',
    left: 0,
    right: 0,
    bottom: '22%',
    backgroundColor: 'rgba(11, 27, 56, 0.55)',
  },
  lowerAbyssLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '38%',
    backgroundColor: 'rgba(5, 11, 24, 0.85)',
  },
  primaryGlow: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 210,
    top: -92,
    left: -67,
    backgroundColor: 'rgba(56, 189, 248, 0.11)',
  },
  secondaryGlow: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    bottom: -88,
    right: -61,
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
  },
});
