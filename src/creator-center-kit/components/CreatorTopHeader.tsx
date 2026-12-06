import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface CreatorTopHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showReadOnlyBadge?: boolean;
}

export const CreatorTopHeader: React.FC<CreatorTopHeaderProps> = ({
  title,
  subtitle,
  onBack,
  showReadOnlyBadge = true,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.header,
        { paddingTop: Math.max(insets.top + 8, 16) },
      ]}
    >
      <View style={styles.leftRow}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [
              styles.backBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="chevron-back"
              size={18}
              color={EspressoGoldTheme.colors.creamPrimary}
            />
          </Pressable>
        ) : (
          <View style={styles.brandIconWrap}>
            <Ionicons
              name="sparkles"
              size={15}
              color={EspressoGoldTheme.colors.goldLight}
            />
          </View>
        )}

        <View style={styles.titleBlock}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {showReadOnlyBadge && (
        <View style={styles.readOnlyPill}>
          <Ionicons
            name="lock-closed-outline"
            size={11}
            color={EspressoGoldTheme.colors.goldLight}
          />
          <Text style={styles.readOnlyText}>READ-ONLY</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderBottomWidth: 1,
    borderBottomColor: EspressoGoldTheme.colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: EspressoGoldTheme.colors.glassPill,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.glassPillBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 1,
  },
  readOnlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.glassPill,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.glassPillBorder,
  },
  readOnlyText: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
});
