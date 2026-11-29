import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from './supabase';

type Scope = 'ludo' | 'chess' | 'both';
type Announcement = {
  id: string;
  game_scope: Scope;
  message: string;
  is_active: boolean;
  starts_at: string;
  ends_at: string | null;
  updated_at: string;
};

export default function GamesMarqueeAdminPanel({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [message, setMessage] = useState('');
  const [scope, setScope] = useState<Scope>('both');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('games-marquee', { body: { action: 'admin_list' } });
    setLoading(false);
    if (error) {
      Alert.alert('Games Marquee', error.message || 'Could not load announcements.');
      return;
    }
    setItems(Array.isArray(data?.announcements) ? data.announcements : []);
  };

  useEffect(() => {
    if (visible) void load();
  }, [visible]);

  const resetEditor = () => {
    setEditingId(null);
    setMessage('');
    setScope('both');
  };

  const save = async (active: boolean) => {
    const clean = message.trim();
    if (!clean || clean.length > 240) {
      Alert.alert('Message required', 'Write a plain-text message of 1 to 240 characters.');
      return;
    }
    if (!supabase) {
      Alert.alert('Not connected', 'MEEi server configuration is unavailable.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.functions.invoke('games-marquee', {
      body: {
        action: 'admin_upsert',
        announcement_id: editingId,
        game_scope: scope,
        message: clean,
        is_active: active,
      },
    });
    setSaving(false);
    if (error) {
      Alert.alert('Could not save', error.message || 'Please try again.');
      return;
    }
    resetEditor();
    await load();
  };

  const edit = (item: Announcement) => {
    setEditingId(item.id);
    setMessage(item.message);
    setScope(item.game_scope);
  };

  const setActive = async (item: Announcement, active: boolean) => {
    if (!supabase) return;
    const { error } = await supabase.functions.invoke('games-marquee', {
      body: {
        action: 'admin_upsert',
        announcement_id: item.id,
        game_scope: item.game_scope,
        message: item.message,
        is_active: active,
        starts_at: item.starts_at,
        ends_at: item.ends_at,
      },
    });
    if (error) Alert.alert('Could not update', error.message || 'Please try again.');
    else await load();
  };

  const remove = (item: Announcement) => {
    Alert.alert('Delete announcement?', 'This announcement will be removed from the game ticker.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        if (!supabase) return;
        const { error } = await supabase.functions.invoke('games-marquee', {
          body: { action: 'admin_delete', announcement_id: item.id },
        });
        if (error) Alert.alert('Could not delete', error.message || 'Please try again.');
        else {
          if (editingId === item.id) resetEditor();
          await load();
        }
      }},
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.close}><Text style={styles.closeText}>‹</Text></Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>MEEi ADMIN</Text>
            <Text style={styles.title}>Games Marquee</Text>
          </View>
          <Text style={styles.count}>{items.length}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.editor}>
            <Text style={styles.section}>{editingId ? 'Edit announcement' : 'Create announcement'}</Text>
            <Text style={styles.hint}>This message scrolls above the selected game board. Plain text only, up to 240 characters.</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Write an announcement for players…"
              placeholderTextColor="#8795A9"
              multiline
              maxLength={240}
              style={styles.input}
            />
            <Text style={styles.counter}>{message.length}/240</Text>
            <View style={styles.preview}>
              <Text style={styles.previewLabel}>TICKER PREVIEW</Text>
              <Text style={styles.previewMessage}>📢 {message.trim() || 'Your announcement will scroll above the game board'}</Text>
            </View>
            <View style={styles.scopeRow}>
              {(['ludo', 'chess', 'both'] as Scope[]).map(value => (
                <Pressable key={value} onPress={() => setScope(value)} style={[styles.scope, scope === value && styles.scopeActive]}>
                  <Text style={[styles.scopeText, scope === value && styles.scopeTextActive]}>{value === 'both' ? 'Both' : value === 'ludo' ? 'Ludo' : 'Chess'}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.actionRow}>
              <Pressable disabled={saving} onPress={() => void save(true)} style={styles.publish}>
                <Text style={styles.publishText}>{saving ? 'Saving…' : editingId ? 'Save & publish' : 'Publish now'}</Text>
              </Pressable>
              <Pressable disabled={saving} onPress={() => void save(false)} style={styles.pauseDraft}>
                <Text style={styles.pauseDraftText}>Save paused</Text>
              </Pressable>
            </View>
            {editingId ? <Pressable onPress={resetEditor} style={styles.cancelEdit}><Text style={styles.cancelEditText}>Cancel editing</Text></Pressable> : null}
          </View>

          <View style={styles.listHeader}>
            <Text style={styles.section}>Announcements</Text>
            <Pressable onPress={() => void load()}><Text style={styles.refresh}>Refresh</Text></Pressable>
          </View>
          {loading ? <ActivityIndicator color="#2878D8" style={{ marginTop: 18 }} /> :
            items.length === 0 ? <Text style={styles.empty}>No announcements yet.</Text> :
            items.map(item => (
              <View key={item.id} style={styles.item}>
                <View style={styles.itemTop}>
                  <Text style={styles.scopeBadge}>{item.game_scope.toUpperCase()}</Text>
                  <Text style={[styles.status, item.is_active && styles.statusActive]}>{item.is_active ? 'ACTIVE' : 'PAUSED'}</Text>
                </View>
                <Text style={styles.itemMessage}>{item.message}</Text>
                <View style={styles.itemActions}>
                  <Pressable onPress={() => edit(item)}><Text style={styles.link}>Edit</Text></Pressable>
                  <Pressable onPress={() => void setActive(item, !item.is_active)}><Text style={styles.link}>{item.is_active ? 'Pause' : 'Resume'}</Text></Pressable>
                  <Pressable onPress={() => remove(item)}><Text style={styles.delete}>Delete</Text></Pressable>
                </View>
              </View>
            ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F4F7FC', paddingTop: 34 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 17, paddingBottom: 14, borderBottomWidth: 1, borderColor: '#DCE7F5' },
  close: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#E7EFF9', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#14233B', fontSize: 31, marginTop: -5 },
  kicker: { color: '#4D80B9', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  title: { color: '#14233B', fontSize: 22, fontWeight: '900' },
  count: { color: '#2B6EB8', backgroundColor: '#EAF2FC', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, fontWeight: '900' },
  content: { padding: 16, gap: 14, paddingBottom: 34 },
  editor: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE7F5', borderRadius: 18, padding: 14, gap: 10 },
  section: { color: '#14233B', fontSize: 15, fontWeight: '900' },
  hint: { color: '#71819A', fontSize: 11, lineHeight: 16 },
  input: { minHeight: 88, borderWidth: 1, borderColor: '#DCE7F5', borderRadius: 12, padding: 12, color: '#14233B', textAlignVertical: 'top', backgroundColor: '#F8FAFD' },
  counter: { color: '#8795A9', fontSize: 10, textAlign: 'right', marginTop: -6 },
  preview: { backgroundColor: '#10213B', borderRadius: 12, padding: 12, gap: 6 },
  previewLabel: { color: '#FFD978', fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  previewMessage: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', lineHeight: 18 },
  scopeRow: { flexDirection: 'row', gap: 8 },
  scope: { flex: 1, paddingVertical: 10, borderRadius: 11, backgroundColor: '#EEF3FA', alignItems: 'center' },
  scopeActive: { backgroundColor: '#10213B' },
  scopeText: { color: '#61738D', fontSize: 11, fontWeight: '800' },
  scopeTextActive: { color: '#FFFFFF' },
  actionRow: { flexDirection: 'row', gap: 8 },
  publish: { flex: 1, backgroundColor: '#10213B', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  publishText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  pauseDraft: { paddingHorizontal: 13, backgroundColor: '#EAF2FC', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  pauseDraftText: { color: '#2B6EB8', fontSize: 10, fontWeight: '900' },
  cancelEdit: { alignSelf: 'center', padding: 6 },
  cancelEditText: { color: '#71819A', fontSize: 11, fontWeight: '800' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  refresh: { color: '#2878D8', fontSize: 11, fontWeight: '800' },
  empty: { color: '#8795A9', textAlign: 'center', padding: 20, fontSize: 12 },
  item: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE7F5', borderRadius: 15, padding: 13, gap: 9 },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  scopeBadge: { color: '#2B6EB8', backgroundColor: '#EAF2FC', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, fontSize: 9, fontWeight: '900' },
  status: { color: '#8795A9', fontSize: 9, fontWeight: '900' },
  statusActive: { color: '#34856C' },
  itemMessage: { color: '#14233B', fontSize: 13, fontWeight: '700', lineHeight: 19 },
  itemActions: { flexDirection: 'row', gap: 18 },
  link: { color: '#2878D8', fontSize: 11, fontWeight: '900' },
  delete: { color: '#C84B5C', fontSize: 11, fontWeight: '900' },
});
