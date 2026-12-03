import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { ensureProfileExists } from './profileBootstrap';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileAttempt, setProfileAttempt] = useState(0);

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    let alive = true;
    let authEventVersion = 0;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventVersion += 1;
      if (alive) { setSession(nextSession); setChecking(false); }
    });
    const versionBeforeSessionCheck = authEventVersion;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive || authEventVersion !== versionBeforeSessionCheck) return;
      if (error) setProfileError(error.message);
      setSession(data.session);
      setChecking(false);
    }).catch((error: any) => {
      if (!alive || authEventVersion !== versionBeforeSessionCheck) return;
      setProfileError(error?.message || 'Could not restore your Google session. Please try again.');
      setChecking(false);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session || !supabase || !session.user.email_confirmed_at) { setProfileReady(false); return; }
    let active = true;
    const client = supabase;
    setProfileReady(false);
    setProfileError('');
    const createProfileIfMissing = async () => {
      try {
        await ensureProfileExists({
          user: session.user,
          findProfile: async (userId: string) => {
            const { data, error } = await client.from('profiles').select('id').eq('id', userId).maybeSingle();
            if (error) throw new Error('Could not check your profile: ' + error.message);
            return !!data;
          },
          insertProfile: async (payload: { id: string; username: string; display_name: string }) => {
            const { error } = await client.from('profiles').insert(payload);
            if (error) throw Object.assign(new Error(error.message), { code: error.code });
          },
        });
        if (active) setProfileReady(true);
      } catch (error: any) {
        if (active) setProfileError(error?.message || 'Profile setup failed. Please try again.');
      }
    };
    void createProfileIfMissing();
    return () => { active = false; };
  }, [session, profileAttempt]);

  if (checking || (session && !profileReady && !profileError)) {
    return (
      <View style={styles.loading}>
        <Text style={styles.brand}>MEEi</Text>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.message}>Getting things ready...</Text>
      </View>
    );
  }
  if (!session) return null;
  if (!session.user.email_confirmed_at) {
    return <View style={styles.loading}><Text style={styles.heading}>Google email verification required</Text><Text style={styles.message}>Please finish Google sign-in with a verified Gmail account.</Text></View>;
  }
  if (profileError) {
    return <View style={styles.loading}><Text style={styles.heading}>Finish setting up your profile</Text><Text style={styles.message}>{profileError}</Text><Pressable onPress={() => setProfileAttempt(value => value + 1)} style={styles.button}><Text style={styles.buttonText}>Retry</Text></Pressable></View>;
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#4B26F5', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  brand: { color: '#FFFFFF', fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  heading: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  message: { color: 'rgba(255,255,255,0.88)', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  button: { minHeight: 48, minWidth: 130, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  buttonText: { color: '#4B26F5', fontWeight: '900' },
});
