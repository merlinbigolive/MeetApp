import React from 'react';
import { useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KpiMetricTile as OriginalKpiMetricTile } from './KpiMetricTile';

interface KpiMetricTileCompatProps {
  label: string;
  value: string;
  subCaption: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentGold?: boolean;
  onPress?: () => void;
}

/**
 * Adapter for the supplied screen's prop contract. The original tile component
 * and all of its styling remain untouched; only prop names and responsive width
 * are translated here.
 */
export const KpiMetricTile: React.FC<KpiMetricTileCompatProps> = ({
  label,
  value,
  subCaption,
  icon,
  accentGold,
  onPress,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const tileWidth = Math.max(132, (windowWidth - 42) / 2);

  return (
    <OriginalKpiMetricTile
      width={tileWidth}
      iconName={icon}
      label={label}
      valueText={value}
      subText={subCaption}
      accentGold={accentGold}
      onPress={onPress}
    />
  );
};
