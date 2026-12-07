import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { ReferralCommissionSection } from './ReferralCommissionSection';
import { ReferralCommissionPayload } from './referralCommission.types';

interface ReferralCommissionScreenProps {
  data?: ReferralCommissionPayload | null;
  onBack: () => void;
}

export const ReferralCommissionScreen: React.FC<ReferralCommissionScreenProps> = ({
  data,
  onBack,
}) => {
  if (!data) {
    return (
      <View style={styles.unavailableRoot}>
        <Ionicons name="people-outline" size={30} color={EspressoGoldTheme.colors.goldMid} />
        <Text style={styles.title}>Referral Commission</Text>
        <Text style={styles.message}>
          Direct referral commission data is not connected to the secure server ledger yet. No sample or estimated earnings are shown.
        </Text>
        <Pressable onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>Back to Creator Center</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.backRow}>
        <Ionicons name="arrow-back" size={18} color={EspressoGoldTheme.colors.goldLight} />
        <Text style={styles.backText}>Creator Center</Text>
      </Pressable>
      <ReferralCommissionSection data={data} />
      <Text style={styles.notice}>
        Only personally invited creators are eligible for this report. Indirect/downline activity is excluded; amounts are read-only and server-calculated.
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 28,
  },
  unavailableRoot: {
    flex: 1,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  title: {
    color: EspressoGoldTheme.colors.creamPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  message: {
    color: EspressoGoldTheme.colors.creamSecondary,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
  backButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  backText: {
    color: EspressoGoldTheme.colors.goldLight,
    fontSize: 12,
    fontWeight: '700',
  },
  notice: {
    color: EspressoGoldTheme.colors.creamMuted,
    fontSize: 10,
    lineHeight: 15,
  },
});
