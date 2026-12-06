import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { SubscriptionTier } from '../types/creatorProfile';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface GoldenShineSubButtonProps {
  tier: SubscriptionTier;
  priceLabel?: string;
  onPress: () => void;
}

export const GoldenShineSubButton: React.FC<GoldenShineSubButtonProps> = ({
  tier,
  priceLabel,
  onPress,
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

  const baseLabel =
    tier === 'SVIP'
      ? 'SVIP GOLD'
      : tier === 'VIP'
        ? 'VIP SHINE'
        : 'SUBSCRIBE';

  const displayLabel = priceLabel ? `${baseLabel} · ${priceLabel}` : baseLabel;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Subscription status ${displayLabel}`}
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed]}
    >
      <LinearGradient
        colors={['#F8E29C', '#D8A63E', '#9C6D16', '#E8BD56']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientFill}
      >
        <Animated.View pointerEvents="none" style={[styles.shimmerBeam, sweepStyle]}>
          <LinearGradient
            colors={[
              'rgba(255,255,255,0)',
              'rgba(255,250,224,0.82)',
              'rgba(255,255,255,0)',
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.beamGradient}
          />
        </Animated.View>

        <View style={styles.contentRow}>
          {tier === 'FREE' ? (
            <Ionicons name="sparkles" size={11} color="#261704" />
          ) : (
            <MaterialCommunityIcons name="crown" size={11} color="#261704" />
          )}
          <Text numberOfLines={1} style={styles.buttonText}>
            {displayLabel}
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: EspressoGoldTheme.radii.pill,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 236, 173, 0.72)',
    shadowColor: EspressoGoldTheme.colors.goldMid,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 4,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  gradientFill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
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
});
