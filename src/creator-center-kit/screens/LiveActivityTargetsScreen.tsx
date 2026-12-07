import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MonthlyTargetProgress } from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import {
  CreatorTopHeader,
  SectionCard,
  TargetProgressBar,
} from '../components';

interface LiveActivityTargetsScreenProps {
  liveTargets: MonthlyTargetProgress;
  onBack: () => void;
}

export const LiveActivityTargetsScreen: React.FC<
  LiveActivityTargetsScreenProps
> = ({ liveTargets, onBack }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Live Activity & Targets"
        subtitle={liveTargets.cycleLabel}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SectionCard
          tag="MONTHLY PROGRESS"
          title="Broadcast Qualification Rules"
          elevated
        >
          <View style={styles.progressGroup}>
            <TargetProgressBar
              label="Valid Streaming Days"
              currentValue={liveTargets.liveDaysCompleted}
              targetValue={liveTargets.liveDaysTarget}
              unitLabel="days"
              helperText={`Only days with ≥ ${liveTargets.minDailyMinutesRule} valid broadcast minutes qualify`}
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
            />
          </View>
        </SectionCard>

        <Text style={styles.sectionHeading}>Recent Broadcast Sessions</Text>
        <View style={styles.sessionList}>
          {liveTargets.recentSessions.map((sess) => {
            const hrs = (sess.durationMinutes / 60).toFixed(2);
            return (
              <SectionCard key={sess.id} style={styles.sessionCard}>
                <View style={styles.sessionTop}>
                  <View>
                    <Text style={styles.sessionDate}>{sess.dateLabel}</Text>
                    <Text style={styles.sessionRoom}>{sess.roomTypeLabel}</Text>
                  </View>

                  <View
                    style={[
                      styles.validBadge,
                      sess.validForSalary ? styles.validYes : styles.validNo,
                    ]}
                  >
                    <Ionicons
                      name={
                        sess.validForSalary
                          ? 'checkmark-circle-outline'
                          : 'alert-circle-outline'
                      }
                      size={12}
                      color={
                        sess.validForSalary
                          ? '#7CE898'
                          : '#FF8A82'
                      }
                    />
                    <Text
                      style={[
                        styles.validText,
                        {
                          color: sess.validForSalary
                            ? '#7CE898'
                            : '#FF8A82',
                        },
                      ]}
                    >
                      {sess.validForSalary ? 'ELIGIBLE' : 'BELOW MIN'}
                    </Text>
                  </View>
                </View>

                <View style={styles.sessionBottom}>
                  <Text style={styles.durationText}>
                    Duration: {sess.durationMinutes} mins ({hrs} hrs)
                  </Text>
                  <Text style={styles.beansText}>
                    Gifts: {sess.beansReceived} Beans
                  </Text>
                </View>
              </SectionCard>
            );
          })}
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
    padding: 16,
    gap: 14,
  },
  progressGroup: {
    gap: 14,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  sessionList: {
    gap: 10,
  },
  sessionCard: {
    gap: 8,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionDate: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  sessionRoom: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 1,
  },
  validBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: EspressoGoldTheme.radii.pill,
    borderWidth: 1,
  },
  validYes: {
    backgroundColor: 'rgba(52, 199, 89, 0.14)',
    borderColor: 'rgba(52, 199, 89, 0.38)',
  },
  validNo: {
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
    borderColor: 'rgba(255, 69, 58, 0.38)',
  },
  validText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  sessionBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
  },
  durationText: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  beansText: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
});
