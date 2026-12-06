import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CreatorAccountSummary,
  SubscriptionAndBenefitsInfo,
} from '../types/creatorCenter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import {
  CreatorTopHeader,
  GoldenShineBadge,
  SectionCard,
} from '../components';

interface SubscriptionBenefitsScreenProps {
  account: CreatorAccountSummary;
  info: SubscriptionAndBenefitsInfo;
  onBack: () => void;
}

export const SubscriptionBenefitsScreen: React.FC<
  SubscriptionBenefitsScreenProps
> = ({ account, info, onBack }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Subscription & Benefits"
        subtitle="Account Tier & Creator Perks"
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
          tag="MEMBERSHIP STATUS"
          title={account.name}
          rightSlot={<GoldenShineBadge tier={info.currentTier} />}
          elevated
        >
          <Text style={styles.validityText}>{info.validityLabel}</Text>
          <View style={styles.separationBanner}>
            <Ionicons
              name="layers-outline"
              size={15}
              color={EspressoGoldTheme.colors.goldLight}
            />
            <Text style={styles.separationText}>
              {info.accountingSeparationNotice}
            </Text>
          </View>
        </SectionCard>

        <Text style={styles.sectionHeading}>Creator Benefits & Controls</Text>
        <View style={styles.benefitList}>
          {info.benefits.map((item) => (
            <SectionCard key={item.id} style={styles.benefitCard}>
              <View style={styles.benefitTop}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name={item.iconName}
                    size={16}
                    color={
                      item.unlocked
                        ? EspressoGoldTheme.colors.goldLight
                        : EspressoGoldTheme.colors.creamMuted
                    }
                  />
                </View>

                <View style={styles.flexOne}>
                  <Text style={styles.benefitTitle}>{item.title}</Text>
                  <Text style={styles.benefitReq}>{item.requirementLabel}</Text>
                </View>

                <View
                  style={[
                    styles.statePill,
                    item.unlocked ? styles.stateActive : styles.stateLocked,
                  ]}
                >
                  <Text
                    style={[
                      styles.stateText,
                      {
                        color: item.unlocked
                          ? '#7CE898'
                          : EspressoGoldTheme.colors.creamMuted,
                      },
                    ]}
                  >
                    {item.unlocked ? 'ACTIVE' : 'LOCKED'}
                  </Text>
                </View>
              </View>

              <Text style={styles.benefitDesc}>{item.description}</Text>
            </SectionCard>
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
    padding: 16,
    gap: 14,
  },
  flexOne: {
    flex: 1,
  },
  validityText: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    marginBottom: 10,
  },
  separationBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.28)',
  },
  separationText: {
    flex: 1,
    fontSize: 10.5,
    lineHeight: 14.5,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  benefitList: {
    gap: 10,
  },
  benefitCard: {
    gap: 8,
  },
  benefitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  benefitReq: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 1,
  },
  statePill: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: EspressoGoldTheme.radii.pill,
    borderWidth: 1,
  },
  stateActive: {
    backgroundColor: 'rgba(52, 199, 89, 0.14)',
    borderColor: 'rgba(52, 199, 89, 0.38)',
  },
  stateLocked: {
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  stateText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  benefitDesc: {
    fontSize: 11.5,
    lineHeight: 16,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
});
