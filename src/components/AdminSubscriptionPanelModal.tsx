import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  AdminRole,
  AdminSubscriptionState,
  CreatorProfileData,
  PaidSubscriptionTier,
  SubscriptionPlanConfig,
  SubscriptionTier,
} from '../types/creatorProfile';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

interface AdminSubscriptionPanelModalProps {
  visible: boolean;
  profile: CreatorProfileData;
  adminState: AdminSubscriptionState;
  onClose: () => void;
  onApplyAdminUpdate: (payload: {
    nextAdminState: AdminSubscriptionState;
    assignedUserTier: SubscriptionTier;
    expiryLabel: string;
    actorRole: AdminRole;
    actorCountry: string;
  }) => void;
}

export const AdminSubscriptionPanelModal: React.FC<
  AdminSubscriptionPanelModalProps
> = ({ visible, profile, adminState, onClose, onApplyAdminUpdate }) => {
  const [actorRole, setActorRole] = useState<AdminRole>('MAIN_ADMIN');
  const [actorCountry, setActorCountry] = useState<string>(profile.countryCode);
  const [masterEnabled, setMasterEnabled] = useState<boolean>(
    adminState.masterEnabled
  );
  const [vipEnabled, setVipEnabled] = useState<boolean>(
    adminState.plans.VIP.enabled
  );
  const [svipEnabled, setSvipEnabled] = useState<boolean>(
    adminState.plans.SVIP.enabled
  );
  const [vipPriceText, setVipPriceText] = useState<string>(
    String(adminState.plans.VIP.price)
  );
  const [svipPriceText, setSvipPriceText] = useState<string>(
    String(adminState.plans.SVIP.price)
  );
  const [vipCycle, setVipCycle] = useState<'monthly' | 'yearly'>(
    adminState.plans.VIP.billingCycle
  );
  const [svipCycle, setSvipCycle] = useState<'monthly' | 'yearly'>(
    adminState.plans.SVIP.billingCycle
  );
  const [assignedTier, setAssignedTier] = useState<SubscriptionTier>(
    profile.subscriptionTier
  );
  const [validityDaysText, setValidityDaysText] = useState<string>('30');

  useEffect(() => {
    if (visible) {
      setMasterEnabled(adminState.masterEnabled);
      setVipEnabled(adminState.plans.VIP.enabled);
      setSvipEnabled(adminState.plans.SVIP.enabled);
      setVipPriceText(String(adminState.plans.VIP.price));
      setSvipPriceText(String(adminState.plans.SVIP.price));
      setVipCycle(adminState.plans.VIP.billingCycle);
      setSvipCycle(adminState.plans.SVIP.billingCycle);
      setAssignedTier(profile.subscriptionTier);
      setActorCountry(profile.countryCode);
      setValidityDaysText('30');
    }
  }, [visible, adminState, profile]);

  const canModifyUser =
    actorRole === 'MAIN_ADMIN' || actorCountry === profile.countryCode;

  const parsePrice = (raw: string, fallback: number): number => {
    const parsed = parseFloat(raw.replace(/[^0-9.]/g, ''));
    if (Number.isNaN(parsed) || parsed < 0) return fallback;
    return Number(parsed.toFixed(2));
  };

  const handleSave = () => {
    if (!canModifyUser) return;

    const nextVipPrice = parsePrice(vipPriceText, adminState.plans.VIP.price);
    const nextSvipPrice = parsePrice(
      svipPriceText,
      adminState.plans.SVIP.price
    );
    const days = Math.max(
      1,
      Math.min(365, parseInt(validityDaysText.replace(/[^0-9]/g, ''), 10) || 30)
    );

    const nextPlans: Record<PaidSubscriptionTier, SubscriptionPlanConfig> = {
      VIP: {
        ...adminState.plans.VIP,
        enabled: vipEnabled,
        price: nextVipPrice,
        billingCycle: vipCycle,
      },
      SVIP: {
        ...adminState.plans.SVIP,
        enabled: svipEnabled,
        price: nextSvipPrice,
        billingCycle: svipCycle,
      },
    };

    let effectiveTier: SubscriptionTier = assignedTier;
    if (!masterEnabled) {
      effectiveTier = 'FREE';
    } else if (assignedTier === 'VIP' && !vipEnabled) {
      effectiveTier = 'FREE';
    } else if (assignedTier === 'SVIP' && !svipEnabled) {
      effectiveTier = 'FREE';
    }

    const expiryLabel = !masterEnabled
      ? 'Subscription OFF by Admin'
      : effectiveTier === 'FREE'
        ? 'Free Tier (Admin Set)'
        : `${effectiveTier} Active · ${days}d left`;

    onApplyAdminUpdate({
      nextAdminState: {
        masterEnabled,
        plans: nextPlans,
        auditNote: `Updated by ${actorRole} (${actorCountry})`,
      },
      assignedUserTier: effectiveTier,
      expiryLabel,
      actorRole,
      actorCountry,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons
                name="shield-checkmark"
                size={18}
                color={EspressoGoldTheme.colors.goldMid}
              />
              <Text style={styles.headerTitle}>
                Admin Subscription Control Panel
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons
                name="close"
                size={18}
                color={EspressoGoldTheme.colors.creamPrimary}
              />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.userBanner}>
              <View>
                <Text style={styles.userBannerTitle}>
                  {profile.name} · ID #{profile.publicUserId}
                </Text>
                <Text style={styles.userBannerSub}>
                  Country: {profile.countryCode} · Current Tier:{' '}
                  {profile.subscriptionTier}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  masterEnabled ? styles.statusOn : styles.statusOff,
                ]}
              >
                <Text style={styles.statusBadgeText}>
                  {masterEnabled ? 'SUB ON' : 'SUB OFF'}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>Admin Role & Scope</Text>
            <View style={styles.roleRow}>
              {(['MAIN_ADMIN', 'COUNTRY_ADMIN'] as AdminRole[]).map((role) => (
                <Pressable
                  key={role}
                  onPress={() => setActorRole(role)}
                  style={[
                    styles.roleChip,
                    actorRole === role && styles.roleChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.roleText,
                      actorRole === role && styles.roleTextActive,
                    ]}
                  >
                    {role}
                  </Text>
                </Pressable>
              ))}
            </View>

            {actorRole === 'COUNTRY_ADMIN' && (
              <View style={styles.scopeBox}>
                <Text style={styles.scopeHint}>
                  COUNTRY_ADMIN Region (User Region: {profile.countryCode}):
                </Text>
                <View style={styles.countryChips}>
                  {['IN', 'AE', 'US'].map((code) => (
                    <Pressable
                      key={code}
                      onPress={() => setActorCountry(code)}
                      style={[
                        styles.countryChip,
                        actorCountry === code && styles.countryChipSelected,
                      ]}
                    >
                      <Text style={styles.countryChipText}>{code}</Text>
                    </Pressable>
                  ))}
                </View>
                {!canModifyUser && (
                  <Text style={styles.guardError}>
                    Fail-closed guard: {actorCountry} admin cannot modify user
                    in {profile.countryCode}.
                  </Text>
                )}
              </View>
            )}

            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <View style={styles.flexOne}>
                  <Text style={styles.cardTitle}>
                    Subscription Feature (ON / OFF)
                  </Text>
                  <Text style={styles.cardSub}>
                    Controls whether user subscription & Golden Shine badge are
                    active
                  </Text>
                </View>
                <Switch
                  value={masterEnabled}
                  disabled={!canModifyUser}
                  onValueChange={setMasterEnabled}
                  trackColor={{
                    false: '#3A312B',
                    true: EspressoGoldTheme.colors.goldMid,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            <Text style={styles.sectionLabel}>
              User Subscription Assignment
            </Text>
            <View style={styles.card}>
              <View style={styles.tierRow}>
                {(['FREE', 'VIP', 'SVIP'] as SubscriptionTier[]).map((t) => {
                  const selected = assignedTier === t;
                  return (
                    <Pressable
                      key={t}
                      disabled={!canModifyUser}
                      onPress={() => setAssignedTier(t)}
                      style={[
                        styles.tierBtn,
                        selected && styles.tierBtnSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tierBtnText,
                          selected && styles.tierBtnTextSelected,
                        ]}
                      >
                        {t}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.validityRow}>
                <Text style={styles.fieldLabel}>Grant Duration (Days)</Text>
                <TextInput
                  value={validityDaysText}
                  editable={canModifyUser}
                  onChangeText={setValidityDaysText}
                  keyboardType="number-pad"
                  placeholder="30"
                  placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
                  style={styles.daysInput}
                />
              </View>
            </View>

            <Text style={styles.sectionLabel}>
              VIP Plan Controls (ON/OFF & Price)
            </Text>
            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <Text style={styles.cardTitle}>VIP Shine Plan</Text>
                <Switch
                  value={vipEnabled}
                  disabled={!canModifyUser || !masterEnabled}
                  onValueChange={setVipEnabled}
                  trackColor={{
                    false: '#3A312B',
                    true: EspressoGoldTheme.colors.success,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.priceRow}>
                <Text style={styles.fieldLabel}>
                  Price ({adminState.plans.VIP.currency})
                </Text>
                <TextInput
                  value={vipPriceText}
                  editable={canModifyUser}
                  onChangeText={setVipPriceText}
                  keyboardType="decimal-pad"
                  placeholder="9.99"
                  placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
                  style={styles.priceInput}
                />
                <Pressable
                  disabled={!canModifyUser}
                  onPress={() =>
                    setVipCycle((prev) =>
                      prev === 'monthly' ? 'yearly' : 'monthly'
                    )
                  }
                  style={styles.cyclePill}
                >
                  <Text style={styles.cycleText}>/{vipCycle}</Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.sectionLabel}>
              SVIP Plan Controls (ON/OFF & Price)
            </Text>
            <View style={styles.card}>
              <View style={styles.cardRowBetween}>
                <Text style={styles.cardTitle}>SVIP Gold Plan</Text>
                <Switch
                  value={svipEnabled}
                  disabled={!canModifyUser || !masterEnabled}
                  onValueChange={setSvipEnabled}
                  trackColor={{
                    false: '#3A312B',
                    true: EspressoGoldTheme.colors.success,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.priceRow}>
                <Text style={styles.fieldLabel}>
                  Price ({adminState.plans.SVIP.currency})
                </Text>
                <TextInput
                  value={svipPriceText}
                  editable={canModifyUser}
                  onChangeText={setSvipPriceText}
                  keyboardType="decimal-pad"
                  placeholder="24.99"
                  placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
                  style={styles.priceInput}
                />
                <Pressable
                  disabled={!canModifyUser}
                  onPress={() =>
                    setSvipCycle((prev) =>
                      prev === 'monthly' ? 'yearly' : 'monthly'
                    )
                  }
                  style={styles.cyclePill}
                >
                  <Text style={styles.cycleText}>/{svipCycle}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footerActions}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={!canModifyUser}
              onPress={handleSave}
              style={[styles.saveBtn, !canModifyUser && styles.saveBtnDisabled]}
            >
              <Text style={styles.saveText}>
                {canModifyUser ? 'Apply to User' : 'Blocked by Scope'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    paddingTop: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: EspressoGoldTheme.colors.hairline,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 32,
  },
  userBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  userBannerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  userBannerSub: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusOn: {
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
  },
  statusOff: {
    backgroundColor: 'rgba(255, 69, 58, 0.2)',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 14,
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  roleChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    alignItems: 'center',
  },
  roleChipActive: {
    borderColor: EspressoGoldTheme.colors.goldMid,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamMuted,
  },
  roleTextActive: {
    color: EspressoGoldTheme.colors.goldLight,
  },
  scopeBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    gap: 8,
  },
  scopeHint: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  countryChips: {
    flexDirection: 'row',
    gap: 8,
  },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  countryChipSelected: {
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  countryChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  guardError: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.danger,
  },
  card: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    padding: 12,
    gap: 10,
  },
  cardRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  cardSub: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 2,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tierBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    alignItems: 'center',
  },
  tierBtnSelected: {
    backgroundColor: EspressoGoldTheme.colors.goldMid,
    borderColor: EspressoGoldTheme.colors.goldLight,
  },
  tierBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  tierBtnTextSelected: {
    color: '#221403',
  },
  validityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  daysInput: {
    width: 84,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12.5,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
    textAlign: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  priceInput: {
    flex: 1,
    maxWidth: 110,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.goldLight,
  },
  cyclePill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  cycleText: {
    fontSize: 11,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: EspressoGoldTheme.colors.hairline,
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
  },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.goldMid,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#221403',
  },
});
