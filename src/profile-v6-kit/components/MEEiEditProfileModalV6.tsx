import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EspressoGoldTheme } from '../theme/espressoGoldTheme';

export type MEEiProfileEditMedia = {
  uri: string;
  type: 'image' | 'video';
  storagePath?: string;
  unavailable?: boolean;
};

type Props = {
  visible: boolean;
  saving?: boolean;
  avatar: MEEiProfileEditMedia | null;
  covers: MEEiProfileEditMedia[];
  onClose: () => void;
  onSave: () => void;
  onPickAvatar: () => void;
  onPickCover: (index?: number) => void;
  onRemoveCover: (index: number) => void;
  onViewMedia: (media: MEEiProfileEditMedia) => void;
  children?: React.ReactNode;
};

export const MEEiEditProfileModalV6: React.FC<Props> = ({
  visible,
  saving = false,
  avatar,
  covers,
  onClose,
  onSave,
  onPickAvatar,
  onPickCover,
  onRemoveCover,
  onViewMedia,
  children,
}) => {
  const visibleCovers = covers.slice(0, 4);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Edit Creator Profile</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close profile editor">
              <Ionicons name="close" size={20} color={EspressoGoldTheme.colors.creamPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.sectionLabel}>Cover Backdrop</Text>
            <View style={styles.coverRow}>
              {visibleCovers.map((item, index) => (
                <View key={item.storagePath || item.uri || String(index)} style={styles.coverCard}>
                  <Pressable onPress={() => onViewMedia(item)} disabled={!!item.unavailable || !item.uri} style={styles.coverThumbWrap}>
                    {item.type === 'image' && !item.unavailable && item.uri
                      ? <Image source={{ uri: item.uri }} style={styles.coverThumb} resizeMode="cover" />
                      : <View style={styles.mediaFallback}><Ionicons name={item.type === 'video' ? 'play-circle-outline' : 'image-outline'} size={22} color={EspressoGoldTheme.colors.creamMuted} /></View>}
                  </Pressable>
                  <View style={styles.coverActions}>
                    <Pressable onPress={() => onPickCover(index)} style={styles.smallAction}>
                      <Ionicons name="refresh-outline" size={12} color={EspressoGoldTheme.colors.goldLight} />
                      <Text style={styles.smallActionText}>Replace</Text>
                    </Pressable>
                    <Pressable onPress={() => onRemoveCover(index)} style={styles.removeAction} accessibilityRole="button" accessibilityLabel={`Remove cover ${index + 1}`}>
                      <Ionicons name="close" size={13} color={EspressoGoldTheme.colors.creamSecondary} />
                    </Pressable>
                  </View>
                </View>
              ))}
              {visibleCovers.length < 4 && (
                <Pressable onPress={() => onPickCover()} style={styles.addCoverCard} accessibilityRole="button" accessibilityLabel="Add cover media">
                  <Ionicons name="add-circle-outline" size={23} color={EspressoGoldTheme.colors.goldMid} />
                  <Text style={styles.addCoverText}>Add Cover</Text>
                </Pressable>
              )}
              {visibleCovers.length === 0 && (
                <Text style={styles.emptyMediaText}>No cover media added</Text>
              )}
            </View>

            <Text style={styles.sectionLabel}>Profile Avatar</Text>
            <View style={styles.avatarRow}>
              <Pressable onPress={() => avatar && onViewMedia(avatar)} disabled={!avatar || !!avatar.unavailable || !avatar.uri} style={styles.avatarPreview}>
                {avatar && !avatar.unavailable && avatar.uri
                  ? <Image source={{ uri: avatar.uri }} style={styles.avatarThumb} />
                  : <View style={styles.avatarFallback}><Ionicons name="person" size={22} color={EspressoGoldTheme.colors.creamMuted} /></View>}
              </Pressable>
              <Pressable onPress={onPickAvatar} style={styles.changeAvatarBtn} accessibilityRole="button" accessibilityLabel="Change profile avatar">
                <Ionicons name="camera-outline" size={16} color={EspressoGoldTheme.colors.goldMid} />
                <Text style={styles.changeAvatarText}>{avatar ? 'Change Avatar' : 'Add Avatar'}</Text>
              </Pressable>
            </View>

            {children}
          </ScrollView>

          <View style={styles.footerActions}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={onSave} disabled={saving} style={[styles.saveBtn, saving && styles.saveBtnDisabled]}>
              <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save Profile'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const MEEiProfileV6EditFormStyles = StyleSheet.create({
  field: { gap: 6, marginBottom: 13 },
  fieldLabel: { color: EspressoGoldTheme.colors.creamSecondary, fontSize: 11, fontWeight: '800' },
  hint: { color: EspressoGoldTheme.colors.creamMuted, fontSize: 10, lineHeight: 15 },
  input: {
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    borderRadius: 12,
    padding: 12,
    color: EspressoGoldTheme.colors.creamPrimary,
    minHeight: 44,
  },
  activityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  activityChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  activityActive: { borderColor: EspressoGoldTheme.colors.goldMid, backgroundColor: EspressoGoldTheme.colors.glassPill },
  activityText: { color: EspressoGoldTheme.colors.creamMuted, fontSize: 11, fontWeight: '700' },
  activeText: { color: EspressoGoldTheme.colors.goldLight },
});

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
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
  sheetTitle: { fontSize: 17, fontWeight: '700', color: EspressoGoldTheme.colors.creamPrimary },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: EspressoGoldTheme.colors.cardSurface,
    alignItems: 'center', justifyContent: 'center',
  },
  scrollContent: { padding: 18, paddingBottom: 32 },
  sectionLabel: {
    fontSize: 12, fontWeight: '700', color: EspressoGoldTheme.colors.creamSecondary,
    marginTop: 12, marginBottom: 8, letterSpacing: 0.4,
  },
  coverRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, alignItems: 'flex-start' },
  coverCard: {
    width: '22.5%', minWidth: 68, borderRadius: 12, overflow: 'hidden',
    backgroundColor: EspressoGoldTheme.colors.cardSurface, borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline,
  },
  coverThumbWrap: { width: '100%', height: 54, overflow: 'hidden' },
  coverThumb: { width: '100%', height: '100%' },
  mediaFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: EspressoGoldTheme.colors.cardSurfaceElevated },
  coverActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingVertical: 3 },
  smallAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 3 },
  smallActionText: { color: EspressoGoldTheme.colors.creamSecondary, fontSize: 8, fontWeight: '700' },
  removeAction: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  addCoverCard: {
    width: '22.5%', minWidth: 68, height: 84, borderRadius: 12, borderWidth: 1,
    borderStyle: 'dashed', borderColor: EspressoGoldTheme.colors.goldDark,
    backgroundColor: EspressoGoldTheme.colors.cardSurface, alignItems: 'center', justifyContent: 'center', gap: 5,
  },
  addCoverText: { color: EspressoGoldTheme.colors.creamSecondary, fontSize: 9, fontWeight: '700' },
  emptyMediaText: { color: EspressoGoldTheme.colors.creamMuted, fontSize: 10, alignSelf: 'center', marginLeft: 8 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarPreview: {
    width: 54, height: 54, borderRadius: 27, overflow: 'hidden',
    borderWidth: 1.5, borderColor: EspressoGoldTheme.colors.goldMid,
    backgroundColor: EspressoGoldTheme.colors.cardSurface, alignItems: 'center', justifyContent: 'center',
  },
  avatarThumb: { width: '100%', height: '100%', borderRadius: 27 },
  avatarFallback: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  changeAvatarBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, paddingVertical: 10,
    borderRadius: 12, borderWidth: 1, borderColor: EspressoGoldTheme.colors.hairline,
    backgroundColor: EspressoGoldTheme.colors.cardSurface,
  },
  changeAvatarText: { color: EspressoGoldTheme.colors.creamPrimary, fontSize: 11, fontWeight: '700' },
  footerActions: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 18,
    borderTopWidth: 1, borderTopColor: EspressoGoldTheme.colors.hairline,
  },
  cancelBtn: {
    flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1,
    borderColor: EspressoGoldTheme.colors.hairline, backgroundColor: EspressoGoldTheme.colors.cardSurface,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelText: { color: EspressoGoldTheme.colors.creamSecondary, fontSize: 12, fontWeight: '700' },
  saveBtn: {
    flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: EspressoGoldTheme.colors.goldMid,
    alignItems: 'center', justifyContent: 'center',
  },
  saveBtnDisabled: { opacity: 0.55 },
  saveText: { color: EspressoGoldTheme.colors.canvasBase, fontSize: 12, fontWeight: '800' },
});
