import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CreatorCenterSnapshot,
  CreatorScreenId,
} from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import {
  CreatorTopHeader,
  GoldenShineBadge,
  KpiMetricTile,
  SectionCard,
  StatusPill,
  TargetProgressBar,
} from '../components';

interface CreatorCenterHomeScreenProps {
  snapshot: CreatorCenterSnapshot;
  onNavigate: (screen: CreatorScreenId) => void;
  onExitCreatorCenter?: () => void;
}

export const CreatorCenterHomeScreen: React.FC<
  CreatorCenterHomeScreenProps
> = ({ snapshot, onNavigate, onExitCreatorCenter }) => {
  const insets = useSafeAreaInsets();
  const { account, beans, liveTargets, premium, salaryReports, withdrawals } =
    snapshot;

  const latestSalary = salaryReports[0];
  const latestWithdrawal = withdrawals[0];
  const refInrEstimate = (
    beans.availableBeans * beans.approvedReferenceRateInr
  ).toFixed(2);

  const modules: {
    id: CreatorScreenId;
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    badge?: string;
  }[] = [
    {
      id: 'BEANS_HISTORY',
      title: 'Beans & Earnings History',
      subtitle: `Separate gift Beans ledger · Ref rate ₹${beans.approvedReferenceRateInr.toFixed(2)}/Bean`,
      icon: 'sparkles-outline',
      badge: `${beans.availableBeans} Beans`,
    },
    {
      id: 'LIVE_TARGETS',
      title: 'Live Activity & Monthly Targets',
      subtitle: `${liveTargets.liveDaysCompleted}/${liveTargets.liveDaysTarget} days · ${liveTargets.eligibleHoursCompleted}/${liveTargets.eligibleHoursTarget} hrs`,
      icon: 'videocam-outline',
    },
    {
      id: 'PREMIUM_ELIGIBILITY',
      title: 'Premium Eligibility & Application',
      subtitle: premium.canSubmitApplication
        ? 'Eligible to submit preview application for Admin review'
        : premium.statusNote,
      icon: 'ribbon-outline',
      badge: premium.canSubmitApplication ? 'APPLY' : undefined,
    },
    {
      id: 'SALARY_REPORT',
      title: 'Monthly Live Salary Report',
      subtitle: 'Server-audited monthly salary statements (separate from Beans)',
      icon: 'document-text-outline',
      badge: latestSalary?.status,
    },
    {
      id: 'WITHDRAWAL_HISTORY',
      title: 'Withdrawal History',
      subtitle: 'Pending, Approved, Paid & Rejected payout audit log',
      icon: 'wallet-outline',
      badge: latestWithdrawal?.status,
    },
    {
      id: 'REFERRAL_COMMISSION',
      title: 'Referral Commission (Direct Invites Only)',
      subtitle: 'Server-calculated commission from personally invited creators only',
      icon: 'people-outline',
      badge: snapshot.referralCommission
        ? `${snapshot.referralCommission.summary.directReferredCount} Direct`
        : 'SERVER',
    },
    {
      id: 'SUBSCRIPTION_BENEFITS',
      title: 'Subscription & Creator Benefits',
      subtitle: `${account.subscriptionTier} tier · Separate from gift & salary accounting`,
      icon: 'shield-checkmark-outline',
    },
  ];

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Creator Center"
        subtitle="MEEi Creator Operations & Earnings"
        isHome
        onBack={onExitCreatorCenter}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {snapshot.isDemoPreview && (
          <View style={styles.demoNoticeBanner}>
            <Ionicons
              name="information-circle-outline"
              size={16}
              color={EspressoGoldTheme.colors.goldLight}
            />
            <Text style={styles.demoNoticeText}>
              Demo Preview Data: Sample placeholders only. Beans, salary,
              withdrawal status, VIP/SVIP, and verification are controlled
              exclusively by MEEi backend.
            </Text>
          </View>
        )}

        <SectionCard elevated>
          <View style={styles.profileRow}>
            {account.avatarUri ? (
              <Image
                source={{ uri: account.avatarUri }}
                style={styles.avatarImage}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Ionicons
                  name="person"
                  size={24}
                  color={EspressoGoldTheme.colors.goldLight}
                />
              </View>
            )}

            <View style={styles.profileMeta}>
              <View style={styles.nameLine}>
                <Text style={styles.creatorName} numberOfLines={1}>
                  {account.name}
                </Text>
                {account.verified ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={EspressoGoldTheme.colors.verifiedBlue}
                  />
                ) : (
                  <View style={styles.unverifiedBadge}>
                    <Text style={styles.unverifiedText}>{snapshot.isDemoPreview ? "UNVERIFIED (DEMO)" : "UNVERIFIED"}</Text>
                  </View>
                )}
              </View>

              <Text style={styles.handleText} numberOfLines={1}>
                {account.handle} · ID #{account.publicUserId} ·{' '}
                {account.countryCode}
              </Text>

              <View style={styles.badgeRow}>
                <GoldenShineBadge tier={account.subscriptionTier} compact />
                <View style={styles.statusChip}>
                  <Text style={styles.statusChipText}>
                    {account.accountStatusLabel}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.validityRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.validityLabel}>Subscription Validity</Text>
              <Text style={styles.validityValue}>
                {account.subscriptionValidUntilLabel}
              </Text>
            </View>
            <Pressable
              onPress={() => onNavigate('SUBSCRIPTION_BENEFITS')}
              style={styles.benefitsBtn}
            >
              <Text style={styles.benefitsBtnText}>Benefits</Text>
              <Ionicons
                name="arrow-forward"
                size={13}
                color={EspressoGoldTheme.colors.creamPrimary}
              />
            </Pressable>
          </View>
        </SectionCard>

        <View style={styles.kpiGrid}>
          <KpiMetricTile
            label="Beans Balance"
            value={`${beans.availableBeans} Beans`}
            subCaption={`Ref ₹${refInrEstimate} (@ ₹${beans.approvedReferenceRateInr.toFixed(2)}/Bean)`}
            icon="sparkles-outline"
            accentGold
            onPress={() => onNavigate('BEANS_HISTORY')}
          />
          <KpiMetricTile
            label="Live Streaming Days"
            value={`${liveTargets.liveDaysCompleted} / ${liveTargets.liveDaysTarget} Days`}
            subCaption={`Min ${liveTargets.minDailyMinutesRule}m/day required`}
            icon="calendar-outline"
            onPress={() => onNavigate('LIVE_TARGETS')}
          />
          <KpiMetricTile
            label="Eligible Live Hours"
            value={`${liveTargets.eligibleHoursCompleted} hrs`}
            subCaption={`Target: ${liveTargets.eligibleHoursTarget} hrs cycle`}
            icon="time-outline"
            onPress={() => onNavigate('LIVE_TARGETS')}
          />
          <KpiMetricTile
            label="Monthly Live Salary"
            value={
              latestSalary?.authoritativeNetSalaryInr === null ||
              latestSalary?.authoritativeNetSalaryInr === undefined
                ? 'Pending Audit'
                : `₹${latestSalary.authoritativeNetSalaryInr.toFixed(2)}`
            }
            subCaption="Separate from Beans & Subs"
            icon="cash-outline"
            onPress={() => onNavigate('SALARY_REPORT')}
          />
        </View>

        <SectionCard
          tag="MONTHLY TARGETS"
          title={liveTargets.cycleLabel}
          rightSlot={
            <Pressable
              onPress={() => onNavigate('LIVE_TARGETS')}
              style={styles.inlineLink}
            >
              <Text style={styles.inlineLinkText}>Details</Text>
              <Ionicons
                name="arrow-forward"
                size={12}
                color={EspressoGoldTheme.colors.creamSecondary}
              />
            </Pressable>
          }
        >
          <View style={styles.progressStack}>
            <TargetProgressBar
              label="Valid Streaming Days"
              currentValue={liveTargets.liveDaysCompleted}
              targetValue={liveTargets.liveDaysTarget}
              unitLabel="days"
            />
            <TargetProgressBar
              label="Eligible Live Hours"
              currentValue={liveTargets.eligibleHoursCompleted}
              targetValue={liveTargets.eligibleHoursTarget}
              unitLabel="hrs"
            />
            <TargetProgressBar
              label="Monthly Gift Beans Milestone"
              currentValue={liveTargets.monthlyBeansCompleted}
              targetValue={liveTargets.monthlyBeansTarget}
              unitLabel="Beans"
              helperText="Synced only from backend gift records"
            />
          </View>
        </SectionCard>

        <SectionCard
          elevated
          tag="PREMIUM CREATOR PROGRAM"
          title="Premium Eligibility Status"
        >
          <Text style={styles.premiumNote}>{premium.statusNote}</Text>
          <View style={styles.premiumFooter}>
            <View style={styles.eligibilityPill}>
              <Ionicons
                name="ribbon-outline"
                size={13}
                color={EspressoGoldTheme.colors.goldLight}
              />
              <Text style={styles.eligibilityText}>
                {premium.status.replace(/_/g, ' ')}
              </Text>
            </View>

            <Pressable
              onPress={() => onNavigate('PREMIUM_ELIGIBILITY')}
              style={styles.ctaWrapper}
            >
              <LinearGradient
                colors={[
                  EspressoGoldTheme.gradients.goldShine[0],
                  EspressoGoldTheme.gradients.goldShine[1],
                  EspressoGoldTheme.gradients.goldShine[2],
                  EspressoGoldTheme.gradients.goldShine[3],
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.ctaButton}
              >
                <Text style={styles.ctaButtonText}>
                  {premium.canSubmitApplication ? 'Review & Apply' : 'View Status'}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        </SectionCard>

        <View style={styles.snapshotGrid}>
          {latestSalary ? (
            <Pressable
              onPress={() => onNavigate('SALARY_REPORT')}
              style={styles.snapshotCard}
            >
              <Text style={styles.snapshotTag}>MONTHLY SALARY</Text>
              <Text style={styles.snapshotTitle} numberOfLines={1}>
                {latestSalary.monthLabel}
              </Text>
              <StatusPill status={latestSalary.status} />
            </Pressable>
          ) : null}

          {latestWithdrawal ? (
            <Pressable
              onPress={() => onNavigate('WITHDRAWAL_HISTORY')}
              style={styles.snapshotCard}
            >
              <Text style={styles.snapshotTag}>LATEST WITHDRAWAL</Text>
              <Text style={styles.snapshotTitle} numberOfLines={1}>
                {latestWithdrawal.referenceCode}
              </Text>
              <StatusPill status={latestWithdrawal.status} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeading}>All Creator Center Modules</Text>
        </View>

        <View style={styles.moduleList}>
          {modules.map((mod) => (
            <Pressable
              key={mod.id}
              onPress={() => onNavigate(mod.id)}
              style={({ pressed }) => [
                styles.moduleRow,
                pressed && styles.moduleRowPressed,
              ]}
            >
              <View style={styles.moduleIconCircle}>
                <Ionicons
                  name={mod.icon}
                  size={18}
                  color={EspressoGoldTheme.colors.goldLight}
                />
              </View>
              <View style={styles.moduleTextCol}>
                <Text style={styles.moduleTitle}>{mod.title}</Text>
                <Text style={styles.moduleSub} numberOfLines={1}>
                  {mod.subtitle}
                </Text>
              </View>
              {mod.badge ? (
                <View style={styles.moduleBadge}>
                  <Text style={styles.moduleBadgeText}>{mod.badge}</Text>
                </View>
              ) : null}
              <Ionicons
                name="chevron-forward"
                size={16}
                color={EspressoGoldTheme.colors.creamMuted}
              />
            </Pressable>
          ))}
        </View>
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
  demoNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: EspressoGoldTheme.radii.md,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.28)',
  },
  demoNoticeText: {
    flex: 1,
    fontSize: 10.5,
    lineHeight: 14.5,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: EspressoGoldTheme.colors.goldMid,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  profileMeta: {
    flex: 1,
    gap: 3,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  creatorName: {
    fontSize: 16,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    flexShrink: 1,
  },
  unverifiedBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  unverifiedText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamMuted,
  },
  handleText: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  statusChipText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: EspressoGoldTheme.colors.hairline,
    marginVertical: 12,
  },
  validityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  validityLabel: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamMuted,
    fontWeight: '600',
  },
  validityValue: {
    fontSize: 12,
    color: EspressoGoldTheme.colors.creamPrimary,
    fontWeight: '700',
    marginTop: 2,
  },
  benefitsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.glassPill,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.glassBorder,
  },
  benefitsBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  inlineLinkText: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  progressStack: {
    gap: 12,
  },
  premiumNote: {
    fontSize: 11.5,
    lineHeight: 16.5,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginBottom: 12,
  },
  premiumFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eligibilityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  eligibilityText: {
    fontSize: 10,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  ctaWrapper: {
    borderRadius: EspressoGoldTheme.radii.pill,
    overflow: 'hidden',
  },
  ctaButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: EspressoGoldTheme.radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 236, 173, 0.72)',
  },
  ctaButtonText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#261704',
  },
  snapshotGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  snapshotCard: {
    flex: 1,
    padding: 12,
    borderRadius: EspressoGoldTheme.radii.lg,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    gap: 6,
  },
  snapshotTag: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  snapshotTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  sectionHeader: {
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  moduleList: {
    gap: 8,
  },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    borderRadius: EspressoGoldTheme.radii.lg,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  moduleRowPressed: {
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
  },
  moduleIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  moduleTextCol: {
    flex: 1,
    gap: 2,
  },
  moduleTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  moduleSub: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  moduleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: EspressoGoldTheme.radii.pill,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.34)',
  },
  moduleBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
});
