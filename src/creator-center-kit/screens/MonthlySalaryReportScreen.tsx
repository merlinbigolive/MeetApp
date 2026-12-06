import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MonthlySalaryReportItem } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { CreatorTopHeader, SectionCard, StatusPill } from '../components';

interface MonthlySalaryReportScreenProps {
  reports: MonthlySalaryReportItem[];
  onBack: () => void;
}

export const MonthlySalaryReportScreen: React.FC<
  MonthlySalaryReportScreenProps
> = ({ reports, onBack }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Monthly Live Salary Report"
        subtitle="Authoritative Backend Salary Statements"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.policyBox}>
          <Ionicons
            name="shield-checkmark-outline"
            size={15}
            color={EspressoGoldTheme.colors.goldLight}
          />
          <Text style={styles.policyText}>
            Salary figures are computed and approved exclusively by MEEi
            authoritative backend services. Reference rate: ₹0.50/Bean.
            Subscription income is excluded from Live Salary.
          </Text>
        </View>

        {reports.map((rep) => (
          <SectionCard
            key={rep.id}
            tag="MONTHLY STATEMENT"
            title={rep.monthLabel}
            rightSlot={<StatusPill status={rep.status} />}
            elevated={rep.status === 'PENDING'}
          >
            <View style={styles.gridRow}>
              <View style={styles.cell}>
                <Text style={styles.cellLabel}>Eligible Days</Text>
                <Text style={styles.cellValue}>{rep.eligibleDays} days</Text>
              </View>
              <View style={styles.cell}>
                <Text style={styles.cellLabel}>Eligible Hours</Text>
                <Text style={styles.cellValue}>{rep.eligibleHours} hrs</Text>
              </View>
              <View style={styles.cell}>
                <Text style={styles.cellLabel}>Qualified Beans</Text>
                <Text style={styles.cellValue}>{rep.qualifiedBeans}</Text>
              </View>
            </View>

            <View style={styles.salaryFooter}>
              <View>
                <Text style={styles.salaryLabel}>
                  Authoritative Net Salary (Ref ₹{rep.referenceRateInr.toFixed(2)}/Bean)
                </Text>
                <Text style={styles.salaryAmount}>
                  {rep.authoritativeNetSalaryInr === null
                    ? 'Pending Backend Calculation'
                    : `₹${rep.authoritativeNetSalaryInr.toFixed(2)}`}
                </Text>
              </View>
            </View>

            <Text style={styles.auditNote}>
              {rep.reviewedByNote}
              {rep.settledDateLabel ? ` · Settled: ${rep.settledDateLabel}` : ''}
            </Text>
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
    padding: 16,
    gap: 12,
  },
  policyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.28)',
  },
  policyText: {
    flex: 1,
    fontSize: 10.5,
    lineHeight: 14.5,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  cell: {
    flex: 1,
    padding: 9,
    borderRadius: 10,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  cellLabel: {
    fontSize: 9.5,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  cellValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    marginTop: 2,
  },
  salaryFooter: {
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
  },
  salaryLabel: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamMuted,
  },
  salaryAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: EspressoGoldTheme.colors.goldLight,
    marginTop: 2,
  },
  auditNote: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 6,
  },
});
