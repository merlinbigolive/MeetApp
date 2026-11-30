import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export async function startGoogleOAuthSignIn(): Promise<string | null> {
  const client = supabase;
  if (!client) return 'MEEi login is not configured yet. Please try again later.';

  try {
    const redirectTo = 'meetapp://auth/callback';
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data.url) throw new Error('Google sign-in could not be started. Please try again.');

    if (typeof WebBrowser.openAuthSessionAsync !== 'function') {
      throw new Error('The Android browser sign-in module is unavailable in this build.');
    }
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type === 'cancel' || result.type === 'dismiss') {
      return 'Google sign-in was cancelled.';
    }
    if (result.type !== 'success' || !result.url) {
      return 'Google sign-in did not finish. Please try again.';
    }

    const callbackUrl = new URL(result.url);
    const callbackError = callbackUrl.searchParams.get('error_description')
      || callbackUrl.searchParams.get('error')
      || '';
    if (callbackError) throw new Error(callbackError);

    const code = callbackUrl.searchParams.get('code') || '';
    if (!code) throw new Error('Google did not return a valid sign-in code. Check the Supabase redirect settings.');
    const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
    return null;
  } catch (error: any) {
    return error?.message || 'Could not sign in with Google. Please try again.';
  }
}
