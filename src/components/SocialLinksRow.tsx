import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SocialLinkItem } from '../types/creatorProfile';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface SocialLinksRowProps {
  links: SocialLinkItem[];
  onSelectLink: (item: SocialLinkItem) => void;
}

export const SocialLinksRow: React.FC<SocialLinksRowProps> = ({
  links,
  onSelectLink,
}) => {
  return (
    <View style={styles.row}>
      {links.map((item) => {
        const canOpen = item.enabled && Boolean(item.url.trim());
        return (
        <Pressable
          key={item.id}
          disabled={!canOpen}
          onPress={() => {
            if (canOpen) onSelectLink(item);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${item.enabled ? 'Open' : 'Disabled'} ${item.label} profile`}
          accessibilityState={{ disabled: !canOpen }}
          style={({ pressed }) => [
            styles.iconCircle,
            !canOpen && styles.iconDisabled,
            pressed && canOpen && styles.iconPressed,
          ]}
        >
          <Ionicons
            name={item.iconName}
            size={17}
            color={canOpen ? EspressoGoldTheme.colors.creamPrimary : EspressoGoldTheme.colors.creamMuted}
          />
        </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 18,
    flexWrap: 'wrap',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconDisabled: {
    opacity: 0.55,
  },
  iconPressed: {
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    transform: [{ scale: 0.94 }],
  },
});
