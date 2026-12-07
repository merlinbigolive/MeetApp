import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CreatorAccountSummary,
  PremiumEligibilityInfo,
} from '../types/creatorCenter';
import { defaultCreatorCenterService } from '../services/creatorCenterAdapter';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';
import { CreatorTopHeader, SectionCard } from '../components';

interface PremiumEligibilityScreenProps {
  account: CreatorAccountSummary;
  premium: PremiumEligibilityInfo;
  onBack: () => void;
}

export const PremiumEligibilityScreen: React.FC<
  PremiumEligibilityScreenProps
> = ({ account, premium, onBack }) => {
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState('Travel & Lifestyle');
  const [note, setNote] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleApply = async () => {
    if (!premium.canSubmitApplication || submitting) return;
    setSubmitting(true);
    try {
      const res =
        await defaultCreatorCenterService.submitPremiumCreatorApplication({
          creatorId: account.id,
          publicUserId: account.publicUserId,
          preferredCategory: category.trim() || 'General Live Creator',
          contactNote: note.trim(),
        });
      if (res.acceptedForReview) {
        setSubmittedTicket(res.referenceTicketId);
        Alert.alert('Application Submitted', res.message);
      } else {
        Alert.alert('Unable to Submit', res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <CreatorTopHeader
        title="Premium Eligibility"
        subtitle="Creator Verification & Agency Review"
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
          tag="ELIGIBILITY STATUS"
          title={premium.status.replace(/_/g, ' ')}
          elevated
        >
          <Text style={styles.noteText}>{premium.statusNote}</Text>
          <Text style={styles.updatedText}>
            Last Synced: {premium.lastUpdatedLabel}
          </Text>
        </SectionCard>

        <SectionCard
          tag="QUALIFICATION CHECKLIST"
          title="Server-Verified Criteria"
        >
          <View style={styles.criteriaList}>
            {premium.criteria.map((c) => (
              <View key={c.id} style={styles.criterionRow}>
                <Ionicons
                  name={c.met ? 'checkmark-circle' : 'close-circle'}
                  size={17}
                  color={
                    c.met
                      ? EspressoGoldTheme.colors.success
                      : EspressoGoldTheme.colors.danger
                  }
                />
                <View style={styles.flexOne}>
                  <Text style={styles.criterionLabel}>{c.label}</Text>
                  <Text style={styles.criterionMeta}>
                    Current: {c.currentValueLabel} · Required:{' '}
                    {c.requiredValueLabel}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </SectionCard>

        {premium.canSubmitApplication && (
          <SectionCard
            tag="PREMIUM APPLICATION"
            title="Submit for Admin Review"
            elevated
          >
            <Text style={styles.fieldLabel}>Primary Live Category</Text>
            <TextInput
              value={category}
              onChangeText={setCategory}
              editable={!submittedTicket}
              placeholder="e.g. Travel & Lifestyle, Music, Talk"
              placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>
              Optional Note for Creator Operations
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              editable={!submittedTicket}
              multiline
              numberOfLines={3}
              placeholder="Share schedule or content highlights..."
              placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
              style={[styles.input, styles.textArea]}
            />

            {submittedTicket ? (
              <View style={styles.submittedBanner}>
                <Ionicons
                  name="time-outline"
                  size={15}
                  color={EspressoGoldTheme.colors.goldLight}
                />
                <Text style={styles.submittedText}>
                  Application Queued ({submittedTicket}) · Status: PENDING
                  ADMIN APPROVAL
                </Text>
              </View>
            ) : (
              <Pressable
                onPress={handleApply}
                style={styles.submitBtnWrap}
              >
                <LinearGradient
                  colors={EspressoGoldTheme.gradients.goldShine}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.submitBtnFill}
                >
                  <Text style={styles.submitBtnText}>
                    {submitting
                      ? 'Submitting Request...'
                      : 'Apply for Premium Creator'}
                  </Text>
                </LinearGradient>
              </Pressable>
            )}
          </SectionCard>
        )}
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
  noteText: {
    fontSize: 12,
    lineHeight: 17,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  updatedText: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 6,
  },
  criteriaList: {
    gap: 11,
  },
  criterionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: EspressoGoldTheme.colors.hairline,
  },
  criterionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  criterionMeta: {
    fontSize: 10.5,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 8,
    marginBottom: 6,
  },
  input: {
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  submitBtnWrap: {
    marginTop: 14,
    borderRadius: EspressoGoldTheme.radii.pill,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 236, 173, 0.72)',
    ...EspressoGoldTheme.shadows.goldPill,
  },
  submitBtnFill: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#261704',
  },
  submittedBanner: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.35)',
  },
  submittedText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
});
