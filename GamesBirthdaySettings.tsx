import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { supabase } from './supabase';

export default function GamesBirthdaySettings({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [birthday, setBirthday] = useState('');
  const [optedIn, setOptedIn] = useState(false);
  const [timeZone, setTimeZone] = useState('UTC');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible || !supabase) return;
    let active = true;
    setLoading(true);
    void supabase.functions.invoke('games-marquee', { body: { action: 'get_birthday_settings' } })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          Alert.alert('Birthday settings', error.message || 'Could not load your settings.');
          return;
        }
        setBirthday(data?.birthday || '');
        setOptedIn(data?.opted_in === true);
        const detectedZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        setTimeZone(typeof data?.time_zone === 'string' && data.time_zone ? data.time_zone : detectedZone);
      })
      .catch(loadError => {
        if (active) Alert.alert('Birthday settings', loadError instanceof Error ? loadError.message : 'Could not load your settings.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visible]);

  const save = async () => {
    const cleanBirthday = birthday.trim();
    if (optedIn && !/^\d{2}-\d{2}$/.test(cleanBirthday)) {
      Alert.alert('Birthday required', 'Enter your birthday in MM-DD format before enabling display.');
      return;
    }
    if (!supabase) {
      Alert.alert('Not connected', 'MEEi server configuration is unavailable.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.functions.invoke('games-marquee', {
        body: {
          action: 'set_birthday',
          birthday: cleanBirthday || null,
          opted_in: optedIn,
          time_zone: timeZone,
        },
      });
      if (error) {
        Alert.alert('Could not save', error.message || 'Please try again.');
        return;
      }
      Alert.alert('Saved', optedIn
        ? 'Your birthday can now appear in the Ludo and Chess ticker on your birthday.'
        : 'Birthday display is off. Your birthday will not appear in the game ticker.');
      onClose();
    } catch (saveError) {
      Alert.alert('Could not save', saveError instanceof Error ? saveError.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Birthday settings</Text>
            <Pressable onPress={onClose}><Text style={styles.close}>✕</Text></Pressable>
          </View>
          <Text style={styles.description}>Only your birthday month and day are stored privately; your birth year is not stored. Only your username and country flag appear in the game ticker when you turn birthday display on.</Text>
          {loading ? <ActivityIndicator color="#2878D8" style={{ marginVertical: 22 }} /> : <>
            <Text style={styles.label}>Birthday month and day</Text>
            <TextInput
              value={birthday}
              onChangeText={setBirthday}
              placeholder="MM-DD"
              placeholderTextColor="#8795A9"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              style={styles.input}
            />
            <View style={styles.toggleRow}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.toggleTitle}>Show my birthday in Games</Text>
                <Text style={styles.toggleHint}>Only your username and country flag will be shown.</Text>
              </View>
              <Switch value={optedIn} onValueChange={setOptedIn} trackColor={{ true: '#2878D8' }} />
            </View>
            <Pressable disabled={saving} onPress={() => void save()} style={styles.save}>
              <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save settings'}</Text>
            </Pressable>
          </>}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#10213B88', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 32, gap: 13 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#14233B', fontSize: 19, fontWeight: '900' },
  close: { color: '#71819A', fontSize: 19, padding: 4 },
  description: { color: '#71819A', fontSize: 12, lineHeight: 18 },
  label: { color: '#14233B', fontSize: 11, fontWeight: '900' },
  input: { borderWidth: 1, borderColor: '#DCE7F5', borderRadius: 12, minHeight: 44, paddingHorizontal: 12, color: '#14233B', backgroundColor: '#F8FAFD' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  toggleTitle: { color: '#14233B', fontSize: 12, fontWeight: '900' },
  toggleHint: { color: '#8795A9', fontSize: 10, lineHeight: 15 },
  save: { backgroundColor: '#10213B', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
});
