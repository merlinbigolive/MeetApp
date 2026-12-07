import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { CreatorScreenId } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface QuickNavTabsProps {
  activeScreen: CreatorScreenId;
  onSelect: (screen: CreatorScreenId) => void;
}

const TABS: { id: CreatorScreenId; label: string }[] = [
  { id: 'HOME', label: 'Home' },
  { id: 'BEANS_HISTORY', label: 'Beans' },
  { id: 'LIVE_TARGETS', label: 'Live Targets' },
  { id: 'PREMIUM_ELIGIBILITY', label: 'Premium' },
  { id: 'SALARY_REPORT', label: 'Salary' },
  { id: 'WITHDRAWAL_HISTORY', label: 'Withdrawals' },
  { id: 'REFERRAL_COMMISSION', label: 'Referrals' },
  { id: 'SUBSCRIPTION_BENEFITS', label: 'Benefits' },
];

export const QuickNavTabs: React.FC<QuickNavTabsProps> = ({
  activeScreen,
  onSelect,
}) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
      style={styles.bar}
    >
      {TABS.map((tab) => {
        const isActive = tab.id === activeScreen;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onSelect(tab.id)}
            style={[styles.chip, isActive && styles.chipActive]}
          >
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  bar: {
    borderBottomWidth: 1,
    borderBottomColor: EspressoGoldTheme.colors.hairline,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    maxHeight: 50,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  chipActive: {
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamMuted,
  },
  labelActive: {
    color: EspressoGoldTheme.colors.goldLight,
  },
});
