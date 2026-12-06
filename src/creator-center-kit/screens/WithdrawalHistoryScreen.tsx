import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RecordStatus, WithdrawalRecordItem } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { CreatorTopHeader, SectionCard, StatusPill } from '../components';

interface WithdrawalHistoryScreenProps {
  withdrawals: WithdrawalRecordItem[];
  onBack: () => void;
}

type FilterOption = 'ALL' | RecordStatus;
const FILTERS: FilterOption[] = ['ALL', 'PENDING', 'APPROVED', 'PAID', 'REJECTED'];

export const WithdrawalHistoryScreen: React.FC<
  WithdrawalHistoryScreenProps
> = ({ withdrawals, onBack }) => {
  const insets = useSafeAreaInsets();
  const [selectedFilter, setSelectedFilter] = useState<FilterOption>('ALL');

  const filteredWithdrawals = useMemo(() => {
    if (selectedFilter === 'ALL') return withdrawals;
    return withdrawals.filter((w) => w.status === selectedFilter);
  }, [withdrawals, selectedFilter]);

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Withdrawal History"
        subtitle="Read-Only Payout Audit Log"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.filterRow}>
          {FILTERS.map((st) => {
            const active = selectedFilter === st;
            return (
              <Pressable
                key={st}
                onPress={() => setSelectedFilter(st)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {st}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filteredWithdrawals.map((wd) => (
          <SectionCard key={wd.id} tag={wd.requestedAtLabel} title={wd.referenceCode}>
            <View style={styles.topRow}>
              <StatusPill status={wd.status} />
            </View>

            <View style={styles.metaList}>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Beans Debited</Text>
                <Text style={styles.metaVal}>{wd.beansDebited} Beans</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Reference INR Value</Text>
                <Text style={[styles.metaVal, styles.goldText]}>
                  ₹{wd.referenceInrValue.toFixed(2)}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Destination</Text>
                <Text style={styles.metaVal}>
                  {wd.payoutMethodLabel} ({wd.maskedDestination})
                </Text>
              </View>
            </View>

            <Text style={styles.remarks}>{wd.remarks}</Text>
          </SectionCard>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
  },
  scrollContent: {
    padding: EspressoGoldTheme.spacing.lg,
    gap: EspressoGoldTheme.spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  filterChipActive: {
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  filterChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamMuted,
  },
  filterChipTextActive: {
    color: EspressoGoldTheme.colors.goldLight,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 8,
  },
  metaList: {
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaKey: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  metaVal: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  goldText: {
    fontWeight: '800',
    color: EspressoGoldTheme.colors.goldLight,
  },
  remarks: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
  },
});
