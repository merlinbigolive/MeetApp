import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  StyleSheet, Text, View,
} from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { ensureProfileExists } from './profileBootstrap';
import { startGoogleOAuthSignIn } from './googleAuth';

export default function AuthGate({ children }: { children: React.ReactNode; initialMode?: 'login' | 'signup' }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }
    let alive = true;
    let authEventVersion = 0;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventVersion += 1;
      if (alive) {
        setSession(nextSession);
        setChecking(false);
      }
    });
    const versionBeforeSessionCheck = authEventVersion;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive || authEventVersion !== versionBeforeSessionCheck) return;
      if (error) setMessage(error.message);
      setSession(data.session);
      setChecking(false);
    }).catch((error: any) => {
      if (!alive || authEventVersion !== versionBeforeSessionCheck) return;
      setMessage(error?.message || 'Could not restore your session. Please try again.');
      setChecking(false);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase || !session.user.email || !session.user.email_confirmed_at) {
      setProfileReady(false);
      setProfileError('');
      return;
    }
    let active = true;
    const client = supabase;
    setProfileReady(false);
    setProfileError('');
    const createProfileIfMissing = async () => {
      try {
        await ensureProfileExists({
          user: session.user,
          findProfile: async (userId: string) => {
            const { data, error } = await client
              .from('profiles').select('id').eq('id', userId).maybeSingle();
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

  const signInWithGoogle = async () => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    const error = await startGoogleOAuthSignIn();
    if (error) setMessage(error);
    setBusy(false);
  };

  const signOut = async () => {
    if (!supabase || busy) return;
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    if (error) setMessage(error.message);
  };

  if (checking) {
    return <View style={styles.loading}><ActivityIndicator size="large" color="#B8F34A" /></View>;
  }

  if (!supabase) {
    return (
      <View style={styles.root}>
        <View style={styles.panel}>
          <Text style={styles.brand}>MEEi</Text>
          <Text style={styles.heading}>Login setup is not ready</Text>
          <Text style={styles.subheading}>Supabase is not configured. Add the MEEi Supabase URL and public client key to the app build environment.</Text>
        </View>
      </View>
    );
  }

  if (session && !session.user.email_confirmed_at) {
    return (
      <View style={styles.root}>
        <View style={styles.panel}>
          <Text style={styles.brand}>MEEi</Text>
          <Text style={styles.heading}>Google email not verified</Text>
          <Text style={styles.subheading}>MEEi needs a verified Google email address to create or open your account. Choose a verified Google account and try again.</Text>
          <Pressable disabled={busy} onPress={signOut} style={styles.button}>
            {busy ? <ActivityIndicator color="#102016" /> : <Text style={styles.buttonText}>Continue with another account</Text>}
          </Pressable>
        </View>
      </View>
    );
  }

  if (session && !profileReady) {
    if (profileError) {
      return (
        <View style={styles.loading}>
          <Text style={styles.heading}>Finish setting up your profile</Text>
          <Text style={styles.message}>{profileError}</Text>
          <Pressable onPress={() => setProfileAttempt(value => value + 1)} style={styles.button}>
            <Text style={styles.buttonText}>Retry</Text>
          </Pressable>
          <Pressable disabled={busy} onPress={signOut}>
            <Text style={styles.link}>Sign out</Text>
          </Pressable>
        </View>
      );
    }
    return <View style={styles.loading}><ActivityIndicator size="large" color="#B8F34A" /></View>;
  }

  if (session) return <>{children}</>;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.panel}>
        <Text style={styles.brand}>MEEi</Text>
        <Text style={styles.heading}>Welcome to MEEi</Text>
        <Text style={styles.subheading}>Sign in or create your account securely with Google.</Text>
        <Pressable disabled={busy} onPress={signInWithGoogle} style={[styles.button, busy && styles.buttonDisabled]}>
          {busy
            ? <ActivityIndicator color="#102016" />
            : <View style={styles.googleButtonContent}>
                <Text style={styles.googleG}>G</Text>
                <Text style={styles.buttonText}>Continue with Google</Text>
              </View>}
        </Pressable>
        {!!message && <Text style={styles.message}>{message}</Text>}
        <Text style={styles.footnote}>New MEEi accounts are created automatically after Google sign-in. Phone login will be added later.</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B120D', justifyContent: 'center', padding: 24 },
  loading: { flex: 1, backgroundColor: '#0B120D', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  panel: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 16 },
  brand: { color: '#B8F34A', fontSize: 38, fontWeight: '900', textAlign: 'center', letterSpacing: 3 },
  heading: { color: '#F2F7EC', fontSize: 23, fontWeight: '800', textAlign: 'center', marginTop: 12 },
  subheading: { color: '#B2BDAE', fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 8 },
  button: { minHeight: 54, borderRadius: 13, backgroundColor: '#F7F8FA', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonDisabled: { opacity: 0.7 },
  googleButtonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  googleG: { color: '#4285F4', fontSize: 21, fontWeight: '900' },
  buttonText: { color: '#17202A', fontWeight: '800', fontSize: 15 },
  link: { color: '#B8F34A', textAlign: 'center', fontWeight: '700', padding: 8 },
  message: { color: '#C7D5BE', fontSize: 12, textAlign: 'center', lineHeight: 18 },
  footnote: { color: '#899787', fontSize: 11, textAlign: 'center', lineHeight: 17, marginTop: 8 },
});
