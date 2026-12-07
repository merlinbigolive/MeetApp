import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from 'react-native';
import {
  CreatorCenterSnapshot,
  CreatorScreenId,
} from '../types/creatorCenter';
import {
  ICreatorCenterService,
  setDefaultCreatorCenterService,
  unavailableCreatorCenterService,
} from '../services/creatorCenterAdapter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { QuickNavTabs } from '../components';
import { ReferralCommissionScreen } from '../referralCommission/ReferralCommissionScreen';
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
  authenticatedCreatorId,
  service = unavailableCreatorCenterService,
  initialScreen = 'HOME',
  onExitCreatorCenter,
}) => {
  const [activeScreen, setActiveScreen] =
    useState<CreatorScreenId>(initialScreen);
  const [snapshot, setSnapshot] = useState<CreatorCenterSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setLoadError(null);
    setSnapshot(null);

    // PremiumEligibilityScreen uses the original stable service import.
    // Point that proxy to this Navigator's injected service for this route.
    setDefaultCreatorCenterService(service);

    if (!authenticatedCreatorId) {
      setLoadError('Sign in to view Creator Center.');
      setLoading(false);
      return () => {
        mounted = false;
        setDefaultCreatorCenterService();
      };
    }

    service
      .fetchCreatorCenterSnapshot(authenticatedCreatorId)
      .then((data) => {
        if (!mounted) return;
        if (data.isDemoPreview) {
          throw new Error(
            'Demo preview data is blocked in the authenticated Creator Center.'
          );
        }
        const referral = data.referralCommission;
        if (referral && (
          referral.summary.serverAuthoritative !== true ||
          referral.summary.userEditable !== false ||
          referral.summary.directReferredCount !== referral.directCreators.length ||
          referral.directCreators.some((creator) =>
            creator.referralOrigin !== 'DIRECT_INVITE' ||
            creator.isServerCalculated !== true ||
            creator.allowManualEdit !== false
          )
        )) {
          throw new Error(
            'Referral data must contain only server-calculated direct invites. Indirect or editable commission records are blocked.'
          );
        }
        setSnapshot(data);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Creator Center data is temporarily unavailable.'
        );
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
      setDefaultCreatorCenterService();
    };
  }, [authenticatedCreatorId, service]);

  // Preserve the frozen visual UI while ensuring Android system-back works
  // during loading/error states and from every nested Creator Center screen.
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (activeScreen !== 'HOME') {
          setActiveScreen('HOME');
          return true;
        }
        if (onExitCreatorCenter) {
          onExitCreatorCenter();
          return true;
        }
        return false;
      }
    );

    return () => subscription.remove();
  }, [activeScreen, onExitCreatorCenter]);

  if (loading) {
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

  if (loadError || !snapshot) {
    return (
      <View style={styles.loaderRoot}>
        <Text style={styles.loaderText}>
          {loadError ?? 'Creator Center data is unavailable.'}
        </Text>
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
      case 'REFERRAL_COMMISSION':
        return (
          <ReferralCommissionScreen
            data={snapshot.referralCommission}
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
    padding: 24,
  },
  loaderText: {
    fontSize: 12,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
    textAlign: 'center',
  },
});
