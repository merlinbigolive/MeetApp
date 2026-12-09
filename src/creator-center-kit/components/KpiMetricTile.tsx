import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface KpiMetricTileProps {
  width: number;
  iconName: keyof typeof Ionicons.glyphMap;
  label: string;
  valueText: string;
  subText: string;
  accentGold?: boolean;
  onPress?: () => void;
}

export const KpiMetricTile: React.FC<KpiMetricTileProps> = ({
  width,
  iconName,
  label,
  valueText,
  subText,
  accentGold = false,
  onPress,
}) => {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.tile,
        { width },
        accentGold && styles.goldBorder,
        pressed && onPress && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.iconBadge}>
          <Ionicons
            name={iconName}
            size={14}
            color={
              accentGold
                ? EspressoGoldTheme.colors.goldLight
                : EspressoGoldTheme.colors.creamPrimary
            }
          />
        </View>
        {onPress ? (
          <Ionicons
            name="arrow-forward"
            size={12}
            color={EspressoGoldTheme.colors.creamMuted}
          />
        ) : null}
      </View>

      <Text numberOfLines={1} style={styles.label}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        style={[styles.value, accentGold && styles.valueGold]}
      >
        {valueText}
      </Text>
      <Text numberOfLines={2} style={styles.subText}>
        {subText}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tile: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: EspressoGoldTheme.radii.card,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 114,
  },
  goldBorder: {
    borderColor: 'rgba(230, 184, 76, 0.34)',
  },
  pressed: {
    opacity: 0.85,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: EspressoGoldTheme.colors.badgeDarkBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  value: {
    fontSize: 17,
    fontWeight: '800',
    color: EspressoGoldTheme.colors.creamPrimary,
    marginTop: 2,
  },
  valueGold: {
    color: EspressoGoldTheme.colors.goldLight,
  },
  subText: {
    fontSize: 9.5,
    lineHeight: 13,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 3,
  },
});
