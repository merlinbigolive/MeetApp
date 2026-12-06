import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface TargetProgressBarProps {
  label: string;
  currentValue: number;
  targetValue: number;
  unitLabel: string;
  helperText?: string;
}

export const TargetProgressBar: React.FC<TargetProgressBarProps> = ({
  label,
  currentValue,
  targetValue,
  unitLabel,
  helperText,
}) => {
  const safeTarget = targetValue > 0 ? targetValue : 1;
  const ratio = Math.min(1, Math.max(0, currentValue / safeTarget));
  const pct = Math.round(ratio * 100);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.valueText}>
          {currentValue} / {targetValue} {unitLabel} ({pct}%)
        </Text>
      </View>

      <View style={styles.track}>
        <LinearGradient
          colors={EspressoGoldTheme.gradients.goldShine}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.fill, { width: `${pct}%` }]}
        />
      </View>

      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  valueText: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  track: {
    height: 8,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: EspressoGoldTheme.radii.pill,
  },
  helper: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
  },
});
