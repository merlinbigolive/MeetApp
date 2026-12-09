import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GmailEnvelopeIcon } from './GmailEnvelopeIcon';
import { DEFAULT_SAFE_AUTH_ERROR_MESSAGE, sanitizeSafeAuthErrorMessage } from '../../types/opening';
import type { OpeningScreenProps } from '../../types/opening';

const COLORS = { background: '#FFFFFF', text: '#111111', accent: '#E6B84C', border: '#D9D9D9' };

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  isAuthenticating = false,
  authErrorMessage = null,
  onPressGmailSignIn,
  onClearAuthError,
}) => {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const busy = isAuthenticating || loading;
  const error = sanitizeSafeAuthErrorMessage(authErrorMessage) ?? localError;

  const handleGmail = useCallback(async () => {
    if (busy) return;
    setLocalError(null);
    onClearAuthError?.();
    if (typeof onPressGmailSignIn !== 'function') {
      setLocalError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
      return;
    }
    setLoading(true);
    try {
      const result = await onPressGmailSignIn();
      if (result && result.success === false) {
        setLocalError(sanitizeSafeAuthErrorMessage(result.errorMessage) ?? DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
      }
    } catch {
      setLocalError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
    } finally {
      setLoading(false);
    }
  }, [busy, onClearAuthError, onPressGmailSignIn]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      <View style={styles.content}>
        <View style={styles.brandRow} accessibilityLabel="MEEi">
          <Text style={styles.brandMain}>MEE</Text>
          <Text style={styles.brandAccent}>i</Text>
        </View>
        <Text style={styles.tagline}>Social, Live Gossip Fun</Text>
        {error ? <View style={styles.errorBox} accessibilityRole="alert"><Text style={styles.errorText}>{error}</Text></View> : null}
        <Pressable
          testID="gmail-signin-button"
          accessibilityRole="button"
          accessibilityLabel="Continue With Gmail"
          accessibilityState={{ disabled: busy, busy }}
          disabled={busy}
          onPress={handleGmail}
          style={({ pressed }) => [styles.gmailButton, pressed && !busy && styles.pressed, busy && styles.disabled]}
        >
          {busy ? <ActivityIndicator size="large" color={COLORS.text} /> : <GmailEnvelopeIcon size={30} testID="gmail-signin-icon" />}
          <Text style={styles.gmailText}>{busy ? 'Connecting…' : 'Continue With Gmail'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'baseline' },
  brandMain: { color: COLORS.text, fontSize: 54, fontWeight: '900', letterSpacing: -2.2 },
  brandAccent: { color: COLORS.accent, fontSize: 56, fontWeight: '900', marginLeft: 1 },
  tagline: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 7, marginBottom: 34, textAlign: 'center' },
  gmailButton: { width: '100%', minHeight: 60, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 16, elevation: 2 },
  gmailText: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.68 },
  errorBox: { width: '100%', borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', padding: 12, marginBottom: 14 },
  errorText: { color: '#991B1B', fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
