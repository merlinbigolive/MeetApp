import React from 'react';
import { useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CreatorTopHeader } from './CreatorTopHeader';
import { GoldenShineBadge } from './GoldenShineBadge';
import { KpiMetricTile as OriginalKpiMetricTile } from './KpiMetricTile';
import { QuickNavTabs } from './QuickNavTabs';
import { SectionCard } from './SectionCard';
import { StatusPill } from './StatusPill';
import { TargetProgressBar } from './TargetProgressBar';

export { CreatorTopHeader, GoldenShineBadge, QuickNavTabs, SectionCard, StatusPill, TargetProgressBar };

/** Compatibility bridge: keeps the original KPI tile renderer and maps its original Home-screen prop contract. */
export const KpiMetricTile: React.FC<{
  label: string;
  value: string;
  subCaption: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentGold?: boolean;
  onPress?: () => void;
}> = ({ label, value, subCaption, icon, accentGold, onPress }) => {
  const { width } = useWindowDimensions();
  return <OriginalKpiMetricTile
    width={Math.max(140, (width - 42) / 2)}
    iconName={icon}
    label={label}
    valueText={value}
    subText={subCaption}
    accentGold={accentGold}
    onPress={onPress}
  />;
};
