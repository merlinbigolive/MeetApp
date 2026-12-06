import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface SectionCardProps {
  title?: string;
  tag?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  tag,
  rightSlot,
  children,
  elevated = false,
  style,
}) => {
  return (
    <View
      style={[
        styles.card,
        elevated && styles.elevated,
        style,
      ]}
    >
      {(title || tag || rightSlot) && (
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            {tag ? <Text style={styles.tag}>{tag}</Text> : null}
            {title ? <Text style={styles.title}>{title}</Text> : null}
          </View>
          {rightSlot ? <View>{rightSlot}</View> : null}
        </View>
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: EspressoGoldTheme.radii.card,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    padding: 14,
  },
  elevated: {
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  headerLeft: {
    flex: 1,
  },
  tag: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: EspressoGoldTheme.colors.goldLight,
    marginBottom: 2,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
});
