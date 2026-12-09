import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';
import { ensureProfileExists } from './profileBootstrap';
import { OpeningScreen, type GmailSignInResult } from './src/screens/OpeningScreen';

WebBrowser.maybeCompleteAuthSession();

export default function AuthGate({ children }: { children: React.ReactNode }) {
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
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!alive) return;
      setSession(nextSession);
      setChecking(false);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setMessage('Could not restore your sign-in. Please try again.');
      setSession(data.session);
      setChecking(false);
    }).catch(() => {
      if (!alive) return;
      setMessage('Could not restore your sign-in. Please try again.');
      setChecking(false);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setProfileReady(false);
      setProfileError('');
      return;
    }
    let active = true;
    const client = supabase;
    setProfileReady(false);
    setProfileError('');
    const bootstrap = async () => {
      try {
        await ensureProfileExists({
          user: session.user,
          findProfile: async (userId: string) => {
            const { data, error } = await client.from('profiles').select('id').eq('id', userId).maybeSingle();
            if (error) throw new Error(error.message);
            return !!data;
          },
          insertProfile: async (payload: { id: string; username: string; display_name: string }) => {
            const { error } = await client.from('profiles').insert(payload);
            if (error) throw Object.assign(new Error(error.message), { code: error.code });
          },
        });
        if (active) setProfileReady(true);
      } catch {
        if (active) setProfileError('Your profile could not be loaded. Please try again.');
      }
    };
    void bootstrap();
    return () => { active = false; };
  }, [session, profileAttempt]);

  const signInWithGoogle = async (): Promise<GmailSignInResult> => {
    const client = supabase;
    if (!client || busy) return { success: false, errorMessage: 'Gmail sign-in is not available right now. Please try again.' };
    setBusy(true);
    setMessage('');
    try {
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) throw error || new Error('Google sign-in could not start.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === 'cancel' || result.type === 'dismiss') {
        return { success: false, errorMessage: 'Google sign-in was cancelled.' };
      }
      if (result.type !== 'success' || !result.url) throw new Error('Google sign-in did not return to MEEi.');
      const params = Linking.parse(result.url).queryParams || {};
      const providerError = params.error_description || params.error;
      if (providerError) throw new Error('Google sign-in could not be completed.');
      const codeValue = params.code;
      const code = Array.isArray(codeValue) ? codeValue[0] : codeValue;
      if (typeof code !== 'string' || !code) throw new Error('Google sign-in did not return a valid code.');
      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
      return { success: true };
    } catch {
      setMessage('Unable to sign in with Gmail right now. Please try again.');
      return { success: false, errorMessage: 'Unable to sign in with Gmail right now. Please try again.' };
    } finally {
      setBusy(false);
    }
  };

  if (checking || (session && !profileReady && !profileError)) {
    return <View style={styles.loading}><ActivityIndicator size="large" color="#E6B84C" /></View>;
  }

  if (session && profileError) {
    return (
      <View style={styles.loading}>
        <Text style={styles.heading}>Your profile could not be loaded</Text>
        <Text style={styles.message}>{profileError}</Text>
        <Pressable onPress={() => setProfileAttempt(value => value + 1)} style={styles.retry}>
          <Text style={styles.retryText}>Try Again</Text>
        </Pressable>
        <Pressable onPress={() => { void supabase?.auth.signOut(); }} style={styles.signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>
    );
  }

  if (session) return <>{children}</>;

  return (
    <OpeningScreen
      onGmailPress={signInWithGoogle}
      onClearAuthError={() => setMessage('')}
      isAuthenticating={busy}
      authError={!supabase ? 'MEEi sign-in is not configured. Please try again later.' : message || null}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  heading: { color: '#171311', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  message: { color: '#7F1D1D', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  retry: { minHeight: 48, minWidth: 140, borderRadius: 24, backgroundColor: '#171311', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  retryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  signOut: { padding: 12 },
  signOutText: { color: '#64748B', fontSize: 13, fontWeight: '700' },
});
