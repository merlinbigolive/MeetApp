import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

// This is safe to call on platforms where the browser session is already complete.
if (typeof WebBrowser.maybeCompleteAuthSession === 'function') {
  WebBrowser.maybeCompleteAuthSession();
}

export async function startGoogleOAuthSignIn(): Promise<string | null> {
  const client = supabase;
  if (!client) return 'MEEi login is not configured yet. Please try again later.';

  let stage = 'checking Supabase authentication';
  try {
    const redirectTo = 'meetapp://auth/callback';

    stage = 'starting Google OAuth with Supabase';
    if (typeof client.auth?.signInWithOAuth !== 'function') {
      throw new Error('Supabase signInWithOAuth is unavailable in this app build.');
    }
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data?.url) throw new Error('Google sign-in could not be started. Please try again.');
    // Keep this attempt's verifier selector paired with its callback.
    const flowId = typeof data.flowId === 'string' && data.flowId ? data.flowId : undefined;

    stage = 'opening the Android browser';
    if (typeof WebBrowser.openAuthSessionAsync !== 'function') {
      throw new Error('expo-web-browser openAuthSessionAsync is unavailable in this APK.');
    }
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result?.type === 'cancel' || result?.type === 'dismiss') {
      return 'Google sign-in was cancelled.';
    }
    if (result?.type !== 'success' || !result.url) {
      return 'Google sign-in did not finish. Please try again.';
    }

    stage = 'reading the Google callback';
    if (typeof URL !== 'function') {
      throw new Error('The URL parser is unavailable in this Android runtime.');
    }
    const callbackUrl = new URL(result.url);
    const callbackError = callbackUrl.searchParams.get('error_description')
      || callbackUrl.searchParams.get('error')
      || '';
    if (callbackError) throw new Error(callbackError);

    const code = callbackUrl.searchParams.get('code') || '';
    if (!code) throw new Error('Google did not return a valid sign-in code. Check the Supabase redirect settings.');

    stage = 'exchanging the Google sign-in code';
    if (typeof client.auth?.exchangeCodeForSession !== 'function') {
      throw new Error('Supabase exchangeCodeForSession is unavailable in this app build.');
    }
    const { error: exchangeError } = await client.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );
    if (exchangeError) throw exchangeError;
    return null;
  } catch (error: any) {
    const detail = typeof error?.message === 'string' && error.message
      ? error.message
      : String(error);
    const errorName = typeof error?.name === 'string' ? error.name : 'UnknownError';
    const stack = typeof error?.stack === 'string'
      ? error.stack.split('\n').slice(1, 5).map((line: string) => line.trim()).join(' | ')
      : '';
    return `Google sign-in failed while ${stage}: ${errorName}: ${detail}${stack ? ` [${stack}]` : ''}`;
  }
}
