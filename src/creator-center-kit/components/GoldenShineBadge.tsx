import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SubscriptionTier } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface GoldenShineBadgeProps {
  tier: SubscriptionTier;
  compact?: boolean;
}

export const GoldenShineBadge: React.FC<GoldenShineBadgeProps> = ({
  tier,
  compact = false,
}) => {
  const shimmerProgress = useSharedValue(0);

  useEffect(() => {
    shimmerProgress.value = withRepeat(
      withTiming(1, {
        duration: 2400,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      false
    );
  }, [shimmerProgress]);

  const sweepStyle = useAnimatedStyle(() => {
    const translateX = interpolate(shimmerProgress.value, [0, 1], [-95, 130]);
    return {
      transform: [{ translateX }, { rotate: '22deg' }],
    };
  });

  const label =
    tier === 'SVIP'
      ? 'SVIP GOLD'
      : tier === 'VIP'
        ? 'VIP SHINE'
        : 'STANDARD';

  if (tier === 'FREE') {
    return (
      <View style={styles.freePill}>
        <Ionicons
          name="person-outline"
          size={11}
          color={EspressoGoldTheme.colors.creamSecondary}
        />
        <Text style={styles.freeText}>{label}</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <LinearGradient
        colors={EspressoGoldTheme.gradients.goldShine}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.gradientFill, compact && styles.compactFill]}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.shimmerBeam, sweepStyle]}
        >
          <LinearGradient
            colors={EspressoGoldTheme.gradients.shimmerBeam}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.beamGradient}
          />
        </Animated.View>

        <View style={styles.contentRow}>
          <MaterialCommunityIcons name="crown" size={11} color="#261704" />
          <Text numberOfLines={1} style={styles.buttonText}>
            {label}
          </Text>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: EspressoGoldTheme.radii.pill,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 236, 173, 0.72)',
    ...EspressoGoldTheme.shadows.goldPill,
  },
  gradientFill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  compactFill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  shimmerBeam: {
    position: 'absolute',
    top: -14,
    bottom: -14,
    width: 34,
  },
  beamGradient: {
    flex: 1,
    width: 34,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  buttonText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#261704',
  },
  freePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  freeText: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
});
