import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RecordStatus } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface StatusPillProps {
  status: RecordStatus;
}

const STATUS_META: Record<
  RecordStatus,
  {
    label: string;
    bg: string;
    border: string;
    text: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  PENDING: {
    label: 'PENDING',
    bg: 'rgba(230, 184, 76, 0.16)',
    border: 'rgba(230, 184, 76, 0.42)',
    text: EspressoGoldTheme.colors.goldLight,
    icon: 'time-outline',
  },
  APPROVED: {
    label: 'APPROVED',
    bg: 'rgba(45, 140, 255, 0.16)',
    border: 'rgba(45, 140, 255, 0.42)',
    text: '#8BC2FF',
    icon: 'checkmark-circle-outline',
  },
  PAID: {
    label: 'PAID',
    bg: 'rgba(52, 199, 89, 0.16)',
    border: 'rgba(52, 199, 89, 0.42)',
    text: '#7CE898',
    icon: 'shield-checkmark-outline',
  },
  REJECTED: {
    label: 'REJECTED',
    bg: 'rgba(255, 69, 58, 0.16)',
    border: 'rgba(255, 69, 58, 0.42)',
    text: '#FF8A82',
    icon: 'close-circle-outline',
  },
};

export const StatusPill: React.FC<StatusPillProps> = ({ status }) => {
  const meta = STATUS_META[status];
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: meta.bg, borderColor: meta.border },
      ]}
    >
      <Ionicons name={meta.icon} size={11} color={meta.text} />
      <Text style={[styles.text, { color: meta.text }]}>{meta.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: EspressoGoldTheme.radii.pill,
    borderWidth: 1,
  },
  text: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
