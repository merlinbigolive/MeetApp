import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';
import type { GmailSignInResult } from './src/types/opening';

WebBrowser.maybeCompleteAuthSession();

export interface AuthLoginScreenProps {
  onGmailPress: () => Promise<GmailSignInResult>;
  onClearAuthError: () => void;
  isAuthenticating: boolean;
  authError: string | null;
}

interface AuthGateProps {
  children: React.ReactNode;
  renderLogin: (props: AuthLoginScreenProps) => React.ReactNode;
}

export default function AuthGate({ children, renderLogin }: AuthGateProps) {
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
        const { data, error } = await client.from('profiles')
          .select('id').eq('id', session.user.id).maybeSingle();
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

  const signInWithGoogle = async (): Promise<GmailSignInResult> => {
    const client = supabase;
    if (!client || busy) return { success: false, errorMessage: 'Unable to sign in with Gmail right now. Please try again.' };
    setBusy(true);
    setMessage('');
    try {
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) throw error;
      if (!data.url) throw new Error('Google sign-in did not return an authorization URL.');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === 'cancel' || result.type === 'dismiss') {
        setMessage('Google sign-in was cancelled. You can try again.');
        return { success: false, errorMessage: 'Google sign-in was cancelled.' };
      }
      if (result.type !== 'success' || !result.url) {
        throw new Error('Google sign-in did not return to MEEi. Please try again.');
      }

      const params = Linking.parse(result.url).queryParams || {};
      const providerError = params.error_description || params.error;
      if (providerError) {
        throw new Error(Array.isArray(providerError) ? String(providerError[0]) : String(providerError));
      }
      const codeValue = params.code;
      const code = Array.isArray(codeValue) ? codeValue[0] : codeValue;
      if (typeof code !== 'string' || !code) {
        throw new Error('Google did not return a valid sign-in code. Check the meetapp redirect URL in Supabase.');
      }
      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
      return { success: true };
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.');
      return { success: false, errorMessage: error instanceof Error ? error.message : undefined };
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return <View style={styles.loading}><ActivityIndicator size="large" color="#38BDF8" /></View>;
  }

  if (session && !profileReady) {
    if (profileError) {
      return (
        <View style={styles.loading}>
          <Text style={styles.heading}>Finish setting up your profile</Text>
          <Text style={styles.message}>{profileError}</Text>
          <Pressable onPress={() => setProfileAttempt(value => value + 1)} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      );
    }
    return <View style={styles.loading}><ActivityIndicator size="large" color="#38BDF8" /></View>;
  }

  if (session) return <>{children}</>;

  return <>{renderLogin({
    onGmailPress: signInWithGoogle,
    onClearAuthError: () => setMessage(''),
    isAuthenticating: busy,
    authError: !supabase
      ? 'Supabase is not configured. Add the existing Expo Supabase URL and anon key to the build environment.'
      : message || null,
  })}</>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#040B1A', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  heading: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  message: { color: '#FCA5A5', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  retryButton: { minHeight: 48, minWidth: 140, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  retryText: { color: '#0F172A', fontWeight: '800', fontSize: 15 },
});
