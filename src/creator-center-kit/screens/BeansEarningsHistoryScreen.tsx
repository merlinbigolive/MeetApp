import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeansOverview, RecordStatus } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { CreatorTopHeader, SectionCard, StatusPill } from '../components';

interface BeansEarningsHistoryScreenProps {
  beans: BeansOverview;
  onBack: () => void;
}

type FilterOption = 'ALL' | RecordStatus;
const FILTERS: FilterOption[] = ['ALL', 'PENDING', 'APPROVED', 'PAID', 'REJECTED'];

export const BeansEarningsHistoryScreen: React.FC<
  BeansEarningsHistoryScreenProps
> = ({ beans, onBack }) => {
  const insets = useSafeAreaInsets();
  const [selectedFilter, setSelectedFilter] = useState<FilterOption>('ALL');

  const filteredItems = useMemo(() => {
    if (selectedFilter === 'ALL') return beans.ledger;
    return beans.ledger.filter((item) => item.status === selectedFilter);
  }, [beans.ledger, selectedFilter]);

  const refWalletInr = (
    beans.availableBeans * beans.approvedReferenceRateInr
  ).toFixed(2);

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Beans & Earnings History"
        subtitle="Gift Beans Ledger (Separate from Salary)"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SectionCard elevated tag="BEANS WALLET SUMMARY (DEMO)">
          <Text style={styles.bigBeansValue}>{beans.availableBeans} Beans</Text>

          <View style={styles.subStatsRow}>
            <View style={styles.subStatBox}>
              <Text style={styles.subStatLabel}>Pending Settlement</Text>
              <Text style={styles.subStatVal}>
                {beans.pendingSettlementBeans} Beans
              </Text>
            </View>
            <View style={styles.subStatBox}>
              <Text style={styles.subStatLabel}>Lifetime Earned</Text>
              <Text style={styles.subStatVal}>
                {beans.lifetimeEarnedBeans} Beans
              </Text>
            </View>
          </View>

          <View style={styles.rateBox}>
            <View style={styles.rateHeader}>
              <Ionicons
                name="pricetag-outline"
                size={14}
                color={EspressoGoldTheme.colors.goldLight}
              />
              <Text style={styles.rateTitle}>
                Approved Reference Rate: ₹
                {beans.approvedReferenceRateInr.toFixed(2)} / Bean
              </Text>
            </View>
            <Text style={styles.rateSub}>
              Reference Value: ₹{refWalletInr} · {beans.referenceRateDisclaimer}
            </Text>
          </View>
        </SectionCard>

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

        {filteredItems.map((item) => {
          const itemRefInr = (
            item.beansAmount * item.referenceRateInr
          ).toFixed(2);
          return (
            <SectionCard key={item.id}>
              <View style={styles.ledgerTop}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.ledgerTitle}>{item.title}</Text>
                  <Text style={styles.ledgerMeta}>
                    {item.sourceLabel} · {item.recordedAtLabel}
                  </Text>
                </View>
                <StatusPill status={item.status} />
              </View>

              <View style={styles.ledgerBottom}>
                <Text style={styles.beansDelta}>+{item.beansAmount} Beans</Text>
                <Text style={styles.refAmount}>
                  Ref: ₹{itemRefInr} (@ ₹{item.referenceRateInr.toFixed(2)})
                </Text>
              </View>

              {item.note ? (
                <Text style={styles.ledgerNote}>{item.note}</Text>
              ) : null}
            </SectionCard>
          );
        })}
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
  bigBeansValue: {
    fontSize: 22,
    fontWeight: '800',
    color: EspressoGoldTheme.colors.creamPrimary,
    marginBottom: 12,
  },
  subStatsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  subStatBox: {
    flex: 1,
    padding: 10,
    borderRadius: EspressoGoldTheme.radii.md,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    gap: 3,
  },
  subStatLabel: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  subStatVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  rateBox: {
    padding: 10,
    borderRadius: EspressoGoldTheme.radii.md,
    backgroundColor: 'rgba(23, 19, 17, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.28)',
    gap: 4,
  },
  rateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rateTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  rateSub: {
    fontSize: 10,
    lineHeight: 14,
    color: EspressoGoldTheme.colors.creamSecondary,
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
  ledgerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  ledgerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  ledgerMeta: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  ledgerBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
  },
  beansDelta: {
    fontSize: 12.5,
    fontWeight: '800',
    color: EspressoGoldTheme.colors.goldLight,
  },
  refAmount: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  ledgerNote: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 6,
  },
});
