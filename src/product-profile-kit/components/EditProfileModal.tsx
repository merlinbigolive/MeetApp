import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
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
  CreatorProfileData,
  SocialLinkItem,
} from '../types/creatorProfile';
import {
  AVATAR_PRESETS,
  COVER_PRESETS,
  EspressoGoldTheme,
} from '../theme/espressoGoldTheme';

interface EditProfileModalProps {
  visible: boolean;
  profile: CreatorProfileData;
  masterSubEnabled?: boolean;
  onOpenAdminPanel?: () => void;
  onPickAvatar?: () => void;
  onPickCover?: () => void;
  allowVerifiedToggle?: boolean;
  onClose: () => void;
  onSave: (updated: CreatorProfileData) => Promise<void> | void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  visible,
  profile,
  masterSubEnabled = true,
  onOpenAdminPanel,
  onPickAvatar,
  onPickCover,
  allowVerifiedToggle = false,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(profile.name);
  const [tagline, setTagline] = useState(profile.tagline);
  const [bio, setBio] = useState(profile.bio);
  const [verified, setVerified] = useState(profile.verified);
  const [coverUri, setCoverUri] = useState(profile.coverUri);
  const [avatarUri, setAvatarUri] = useState(profile.avatarUri);
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(
    profile.socialLinks
  );

  useEffect(() => {
    if (visible) {
      setName(profile.name);
      setTagline(profile.tagline);
      setBio(profile.bio);
      setVerified(profile.verified);
      setCoverUri(profile.coverUri);
      setAvatarUri(profile.avatarUri);
      setSocialLinks(profile.socialLinks.map((s) => ({ ...s })));
    }
  }, [visible, profile]);

  const updateSocial = (
    id: SocialLinkItem['id'],
    patch: Partial<SocialLinkItem>
  ) => {
    setSocialLinks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleSave = async () => {
    try {
      await onSave({
      ...profile,
      name: name.trim() || profile.name,
      tagline: tagline.trim() || profile.tagline,
      bio: bio.trim() || profile.bio,
      verified: allowVerifiedToggle ? verified : profile.verified,
      coverUri,
      avatarUri,
      footerBrandText: name.trim() || profile.footerBrandText,
      socialLinks,
      });
      onClose();
    } catch (error) {
      Alert.alert('Profile not saved', error instanceof Error ? error.message : 'Please try again.');
    }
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
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Edit Creator Profile</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons
                name="close"
                size={20}
                color={EspressoGoldTheme.colors.creamPrimary}
              />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionLabel}>Cover Backdrop</Text>
            <View style={styles.presetRow}>
              {!onPickCover && COVER_PRESETS.map((preset) => {
                const active = coverUri === preset.uri;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => setCoverUri(preset.uri)}
                    style={[styles.coverThumbWrap, active && styles.activeBorder]}
                  >
                    <Image
                      source={{ uri: preset.uri }}
                      style={styles.coverThumb}
                    />
                    <Text numberOfLines={1} style={styles.presetCaption}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {onPickCover && <Pressable onPress={onPickCover} style={{ alignSelf: 'flex-start', marginTop: 9, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: EspressoGoldTheme.colors.goldMid, flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ionicons name="image-outline" size={15} color={EspressoGoldTheme.colors.goldMid} /><Text style={{ color: EspressoGoldTheme.colors.creamPrimary, fontSize: 12, fontWeight: '700' }}>Upload cover from gallery</Text></Pressable>}

            <Text style={styles.sectionLabel}>Profile Avatar</Text>
            <View style={styles.presetRow}>
              {!onPickAvatar && AVATAR_PRESETS.map((preset) => {
                const active = avatarUri === preset.uri;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => setAvatarUri(preset.uri)}
                    style={[styles.avatarChip, active && styles.activeBorder]}
                  >
                    <Image
                      source={{ uri: preset.uri }}
                      style={styles.avatarThumb}
                    />
                    <Text style={styles.avatarChipText}>{preset.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {onPickAvatar && <Pressable onPress={onPickAvatar} style={{ alignSelf: 'flex-start', marginTop: 9, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: EspressoGoldTheme.colors.goldMid, flexDirection: 'row', alignItems: 'center', gap: 7 }}><Ionicons name="camera-outline" size={15} color={EspressoGoldTheme.colors.goldMid} /><Text style={{ color: EspressoGoldTheme.colors.creamPrimary, fontSize: 12, fontWeight: '700' }}>Upload avatar from gallery</Text></Pressable>}

            <Text style={styles.sectionLabel}>Display Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Creator Name"
              placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
              style={styles.input}
            />

            <Text style={styles.sectionLabel}>Role / Tagline</Text>
            <TextInput
              value={tagline}
              onChangeText={setTagline}
              placeholder="TRAVEL · LIFESTYLE · CONTENT CREATOR"
              placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
              style={styles.input}
            />

            <Text style={styles.sectionLabel}>Bio</Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
              placeholder="Write your creator bio..."
              placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
              style={[styles.input, styles.bioInput]}
            />

            {allowVerifiedToggle && (
            <View style={styles.toggleCard}>
              <View>
                <Text style={styles.toggleTitle}>Verified Creator Badge</Text>
                <Text style={styles.toggleSub}>
                  Show blue checkmark beside display name
                </Text>
              </View>
              <Switch
                value={verified}
                onValueChange={setVerified}
                trackColor={{
                  false: '#3A312B',
                  true: EspressoGoldTheme.colors.verifiedBlue,
                }}
                thumbColor="#FFFFFF"
              />
            </View>
            )}

            {onOpenAdminPanel && (
              <Pressable onPress={onOpenAdminPanel} style={styles.adminTriggerCard}>
                <View style={styles.adminTriggerLeft}>
                  <Ionicons
                    name="shield-checkmark"
                    size={18}
                    color={EspressoGoldTheme.colors.goldMid}
                  />
                  <View style={styles.flexOne}>
                    <Text style={styles.toggleTitle}>
                      Admin Subscription Control Panel
                    </Text>
                    <Text style={styles.toggleSub}>
                      Feature {masterSubEnabled ? 'ON' : 'OFF'} · Manage VIP/SVIP prices & user tier
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={EspressoGoldTheme.colors.creamSecondary}
                />
              </Pressable>
            )}

            <Text style={styles.sectionLabel}>
              Social Links (All 6 Platforms)
            </Text>
            {socialLinks.map((social) => (
              <View key={social.id} style={styles.socialEditorCard}>
                <View style={styles.socialEditorTop}>
                  <View style={styles.socialEditorTitleRow}>
                    <Ionicons
                      name={social.iconName}
                      size={16}
                      color={EspressoGoldTheme.colors.goldMid}
                    />
                    <Text style={styles.socialEditorLabel}>
                      {social.label}
                    </Text>
                  </View>
                  <Switch
                    value={social.enabled}
                    onValueChange={(val) =>
                      updateSocial(social.id, { enabled: val })
                    }
                    trackColor={{
                      false: '#3A312B',
                      true: EspressoGoldTheme.colors.goldMid,
                    }}
                    thumbColor="#FFFFFF"
                  />
                </View>
                <TextInput
                  value={social.handle}
                  onChangeText={(txt) =>
                    updateSocial(social.id, { handle: txt })
                  }
                  placeholder="@handle or email"
                  placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
                  style={styles.smallInput}
                />
                <TextInput
                  value={social.url}
                  onChangeText={(txt) => updateSocial(social.id, { url: txt })}
                  placeholder="https://..."
                  placeholderTextColor={EspressoGoldTheme.colors.creamMuted}
                  style={styles.smallInput}
                />
              </View>
            ))}
          </ScrollView>

          <View style={styles.footerActions}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveText}>Save Profile</Text>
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
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    paddingTop: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: EspressoGoldTheme.colors.hairline,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 32,
  },
  flexOne: {
    flex: 1,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 12,
    marginBottom: 8,
    letterSpacing: 0.4,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 10,
  },
  coverThumbWrap: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  coverThumb: {
    width: '100%',
    height: 54,
  },
  presetCaption: {
    fontSize: 10,
    color: EspressoGoldTheme.colors.creamSecondary,
    padding: 6,
  },
  activeBorder: {
    borderColor: EspressoGoldTheme.colors.goldMid,
  },
  avatarChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 12,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarThumb: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatarChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: EspressoGoldTheme.colors.creamPrimary,
    flexShrink: 1,
  },
  input: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: EspressoGoldTheme.colors.creamPrimary,
    fontSize: 13,
  },
  bioInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  toggleCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  toggleSub: {
    fontSize: 11,
    color: EspressoGoldTheme.colors.creamMuted,
    marginTop: 2,
  },
  adminTriggerCard: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated,
    borderWidth: 1,
    borderColor: 'rgba(230, 184, 76, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  adminTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  socialEditorCard: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  socialEditorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  socialEditorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  socialEditorLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: EspressoGoldTheme.colors.creamPrimary,
  },
  smallInput: {
    backgroundColor: EspressoGoldTheme.colors.canvasBase,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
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
  saveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#221403',
  },
});
