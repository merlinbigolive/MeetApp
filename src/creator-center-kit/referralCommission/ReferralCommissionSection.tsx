import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ReferralCommissionPayload } from './referralCommission.types';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface ReferralCommissionSectionProps {
  data: ReferralCommissionPayload;
  sectionTitle?: string;
}

export const ReferralCommissionSection: React.FC<ReferralCommissionSectionProps> = ({
  data,
  sectionTitle = 'Referral Commission (Direct Invites Only)',
}) => {
  const { summary, directCreators } = data;

  return (
    <View style={styles.container} accessibilityLabel="Referral Commission Section">
      <View style={styles.headerRow}>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>{sectionTitle}</Text>
          <Text style={styles.subtitle}>
            Personally invited creators ({summary.directReferredCount}) • Server auto-calculated
          </Text>
        </View>
        <View style={styles.lockedBadge}>
          <Text style={styles.lockedBadgeText}>SERVER LOCKED</Text>
        </View>
      </View>

      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, styles.totalCard]}>
          <Text style={styles.kpiLabel}>Total Commission</Text>
          <Text style={styles.kpiBeans}>{summary.totalCommissionBeans.toLocaleString()} Beans</Text>
          <Text style={styles.kpiSub}>₹{summary.totalCommissionInr.toFixed(2)}</Text>
        </View>

        <View style={[styles.kpiCard, styles.pendingCard]}>
          <Text style={styles.kpiLabel}>Pending Commission</Text>
          <Text style={styles.kpiBeans}>{summary.pendingCommissionBeans.toLocaleString()} Beans</Text>
          <Text style={styles.kpiSub}>₹{summary.pendingCommissionInr.toFixed(2)}</Text>
        </View>

        <View style={[styles.kpiCard, styles.payableCard]}>
          <Text style={styles.kpiLabel}>Payable Commission</Text>
          <Text style={styles.kpiBeans}>{summary.payableCommissionBeans.toLocaleString()} Beans</Text>
          <Text style={styles.kpiSub}>₹{summary.payableCommissionInr.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.listContainer}>
        <Text style={styles.listHeading}>Direct Referred Creators Progress</Text>

        {directCreators.length === 0 ? (
          <Text style={styles.emptyText}>No personally invited creators yet.</Text>
        ) : (
          directCreators.map((creator) => {
            const widthPct = `${Math.min(100, Math.max(0, creator.commissionProgressPct))}%` as `${number}%`;
            const statusLabel =
              creator.payoutStatus === 'PAYABLE_READY'
                ? 'Payable'
                : creator.payoutStatus === 'PAID'
                  ? 'Paid'
                  : 'Pending';

            return (
              <View key={creator.creatorId} style={styles.creatorRow}>
                <View style={styles.creatorTopLine}>
                  <View>
                    <Text style={styles.creatorName}>{creator.displayName}</Text>
                    <Text style={styles.creatorHandle}>
                      {creator.handle} • Joined {creator.joinedDateIso}
                    </Text>
                  </View>
                  <View style={styles.rightMetric}>
                    <Text style={styles.commissionValue}>
                      +{creator.serverComputedCommissionBeans.toLocaleString()} Beans
                    </Text>
                    <Text style={styles.statusTag}>{statusLabel}</Text>
                  </View>
                </View>

                <View style={styles.earningsMetaRow}>
                  <Text style={styles.earningsText}>
                    Creator Earnings: {creator.referredCreatorBeansEarned.toLocaleString()} /{' '}
                    {creator.milestoneTargetBeans.toLocaleString()} Beans
                  </Text>
                  <Text style={styles.progressPctText}>{creator.commissionProgressPct}%</Text>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: widthPct }]} />
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.34)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  subtitle: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 2,
  },
  lockedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(230, 184, 76, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.35)',
  },
  lockedBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
    letterSpacing: 0.4,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  totalCard: {
    borderColor: 'rgba(230, 184, 76, 0.35)',
  },
  pendingCard: {
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  payableCard: {
    borderColor: 'rgba(52, 199, 89, 0.35)',
  },
  kpiLabel: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamSecondary,
    fontWeight: '600',
  },
  kpiBeans: {
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 2,
  },
  listContainer: {
    gap: 10,
  },
  listHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  emptyText: {
    fontSize: 12,
    color: EspressoGoldTheme.colors.creamMuted,
    paddingVertical: 8,
  },
  creatorRow: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  creatorTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  creatorName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  creatorHandle: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 1,
  },
  rightMetric: {
    alignItems: 'flex-end',
  },
  commissionValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  statusTag: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 2,
  },
  earningsMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 5,
  },
  earningsText: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  progressPctText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: EspressoGoldTheme.colors.goldMid,
  },
});
