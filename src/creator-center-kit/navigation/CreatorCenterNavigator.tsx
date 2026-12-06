import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  CreatorCenterSnapshot,
  CreatorScreenId,
} from '../types/creatorCenter';
import {
  defaultCreatorCenterService,
  ICreatorCenterService,
} from '../services/creatorCenterAdapter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { QuickNavTabs } from '../components';
import {
  BeansEarningsHistoryScreen,
  CreatorCenterHomeScreen,
  LiveActivityTargetsScreen,
  MonthlySalaryReportScreen,
  PremiumEligibilityScreen,
  SubscriptionBenefitsScreen,
  WithdrawalHistoryScreen,
} from '../screens';

interface CreatorCenterNavigatorProps {
  authenticatedCreatorId?: string;
  service?: ICreatorCenterService;
  initialScreen?: CreatorScreenId;
  onExitCreatorCenter?: () => void;
}

export const CreatorCenterNavigator: React.FC<
  CreatorCenterNavigatorProps
> = ({
  authenticatedCreatorId = 'demo_preview_usr_88492014',
  service = defaultCreatorCenterService,
  initialScreen = 'HOME',
  onExitCreatorCenter,
}) => {
  const [activeScreen, setActiveScreen] =
    useState<CreatorScreenId>(initialScreen);
  const [snapshot, setSnapshot] = useState<CreatorCenterSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    service
      .fetchCreatorCenterSnapshot(authenticatedCreatorId)
      .then((data) => {
        if (mounted) {
          setSnapshot(data);
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [authenticatedCreatorId, service]);

  if (loading || !snapshot) {
    return (
      <View style={styles.loaderRoot}>
        <ActivityIndicator
          size="large"
          color={EspressoGoldTheme.colors.goldMid}
        />
        <Text style={styles.loaderText}>Loading Creator Center...</Text>
      </View>
    );
  }

  const goHome = () => setActiveScreen('HOME');

  const renderActiveScreen = () => {
    switch (activeScreen) {
      case 'BEANS_HISTORY':
        return (
          <BeansEarningsHistoryScreen
            beans={snapshot.beans}
            onBack={goHome}
          />
        );
      case 'LIVE_TARGETS':
        return (
          <LiveActivityTargetsScreen
            liveTargets={snapshot.liveTargets}
            onBack={goHome}
          />
        );
      case 'PREMIUM_ELIGIBILITY':
        return (
          <PremiumEligibilityScreen
            account={snapshot.account}
            premium={snapshot.premium}
            onBack={goHome}
          />
        );
      case 'SALARY_REPORT':
        return (
          <MonthlySalaryReportScreen
            reports={snapshot.salaryReports}
            onBack={goHome}
          />
        );
      case 'WITHDRAWAL_HISTORY':
        return (
          <WithdrawalHistoryScreen
            withdrawals={snapshot.withdrawals}
            onBack={goHome}
          />
        );
      case 'SUBSCRIPTION_BENEFITS':
        return (
          <SubscriptionBenefitsScreen
            account={snapshot.account}
            info={snapshot.subscriptionBenefits}
            onBack={goHome}
          />
        );
      case 'HOME':
      default:
        return (
          <CreatorCenterHomeScreen
            snapshot={snapshot}
            onNavigate={setActiveScreen}
            onExitCreatorCenter={onExitCreatorCenter}
          />
        );
    }
  };

  return (
    <View style={styles.container}>
      <QuickNavTabs
        activeScreen={activeScreen}
        onSelect={setActiveScreen}
      />
      <View style={styles.screenBody}>{renderActiveScreen()}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
  },
  screenBody: {
    flex: 1,
  },
  loaderRoot: {
    flex: 1,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 12,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
});
