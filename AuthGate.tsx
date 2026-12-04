import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  StyleSheet, Text, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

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
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setMessage(error.message);
      setSession(data.session);
      setChecking(false);
    }).catch(error => {
      if (!alive) return;
      setMessage(error instanceof Error ? error.message : 'Could not check your sign-in status.');
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) setSession(nextSession);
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
    const createProfileIfMissing = async () => {
      try {
        const { data, error } = await client
          .from('profiles').select('id').eq('id', session.user.id).maybeSingle();
        if (error) throw new Error('Could not check your profile: ' + error.message);
        if (!data) {
          const emailName = (session.user.email || 'meeiuser').split('@')[0]
            .toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 18) || 'meeiuser';
          const username = emailName + '_' + session.user.id.slice(0, 6);
          const displayName = session.user.user_metadata?.full_name
            || session.user.user_metadata?.name
            || session.user.user_metadata?.display_name
            || emailName;
          const { error: insertError } = await client.from('profiles').insert({
            id: session.user.id,
            username,
            display_name: displayName,
          });
          if (insertError) throw new Error('Could not create your profile: ' + insertError.message);
        }
        if (active) setProfileReady(true);
      } catch (error: unknown) {
        if (active) setProfileError(error instanceof Error ? error.message : 'Profile setup failed. Please try again.');
      }
    };
    void createProfileIfMissing();
    return () => { active = false; };
  }, [session, profileAttempt]);

  const signInWithGoogle = async () => {
    const client = supabase;
    if (!client || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });
      if (error) throw error;
      if (!data.url) throw new Error('Google sign-in did not return an authorization URL.');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === 'cancel' || result.type === 'dismiss') {
        setMessage('Google sign-in was cancelled. You can try again.');
        return;
      }
      if (result.type !== 'success' || !result.url) {
        throw new Error('Google sign-in did not return to MEEi. Please try again.');
      }

      const parsed = Linking.parse(result.url);
      const params = parsed.queryParams || {};
      const providerError = params.error_description || params.error;
      if (providerError) {
        throw new Error(Array.isArray(providerError) ? String(providerError[0]) : String(providerError));
      }
      const codeValue = params.code;
      const code = Array.isArray(codeValue) ? codeValue[0] : codeValue;
      if (typeof code !== 'string' || !code) {
        throw new Error('Google did not return a valid sign-in code. Check the MEEi redirect URL in Supabase.');
      }

      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return <View style={styles.loading}><ActivityIndicator size="large" color="#258FEA" /></View>;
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
        </View>
      );
    }
    return <View style={styles.loading}><ActivityIndicator size="large" color="#258FEA" /></View>;
  }
  if (session) return <>{children}</>;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.panel}>
        <Text style={styles.brand}>MEEi</Text>
        <Text style={styles.heading}>Welcome to MEEi</Text>
        <Text style={styles.subheading}>Meet people. Share moments. Make every connection count.</Text>
        {!supabase ? (
          <Text style={styles.error}>Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to the Expo project's environment variables.</Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue with Gmail"
            disabled={busy}
            onPress={() => void signInWithGoogle()}
            style={({ pressed }) => [styles.googleButton, pressed && !busy ? styles.googleButtonPressed : null, busy && styles.buttonDisabled]}
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : (
              <>
                <Ionicons name="logo-google" size={21} color="#FFFFFF" />
                <Text style={styles.googleButtonText}>Continue with Gmail</Text>
              </>
            )}
          </Pressable>
        )}
        {!!message && <Text accessibilityRole="alert" style={styles.message}>{message}</Text>}
        <Text style={styles.footnote}>Secure sign-in powered by Google.</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'center', padding: 24 },
  loading: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  panel: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 14 },
  brand: { color: '#258FEA', fontSize: 36, fontWeight: '900', textAlign: 'center', letterSpacing: 2 },
  heading: { color: '#172B3A', fontSize: 23, fontWeight: '800', textAlign: 'center', marginTop: 12 },
  subheading: { color: '#667887', fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 10 },
  googleButton: { minHeight: 54, borderRadius: 15, backgroundColor: '#258FEA', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 18 },
  googleButtonPressed: { opacity: 0.86 },
  buttonDisabled: { opacity: 0.72 },
  googleButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  button: { minHeight: 48, minWidth: 150, borderRadius: 13, backgroundColor: '#258FEA', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  message: { color: '#526B7D', fontSize: 12, textAlign: 'center', lineHeight: 18 },
  error: { color: '#B45309', fontSize: 13, textAlign: 'center', lineHeight: 20, padding: 12, backgroundColor: '#FFF7ED', borderRadius: 10 },
  footnote: { color: '#8A98A5', fontSize: 11, textAlign: 'center', marginTop: 12 },
});
