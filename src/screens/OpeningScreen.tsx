import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GmailEnvelopeIcon } from '../components/GmailEnvelopeIcon';

export type GmailSignInResult = { success: true } | { success: false; errorMessage?: string | null };

export interface OpeningScreenProps {
  onGmailPress: () => Promise<GmailSignInResult>;
  onClearAuthError: () => void;
  isAuthenticating: boolean;
  authError: string | null;
}

const SAFE_ERROR = 'Unable to sign in with Gmail right now. Please try again.';

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  onGmailPress, onClearAuthError, isAuthenticating, authError,
}) => {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isBusy = busy || isAuthenticating;

  const handlePress = useCallback(async () => {
    if (isBusy) return;
    setLocalError(null);
    onClearAuthError();
    setBusy(true);
    try {
      const result = await onGmailPress();
      if (!result.success) setLocalError(result.errorMessage || SAFE_ERROR);
    } catch {
      setLocalError(SAFE_ERROR);
    } finally {
      setBusy(false);
    }
  }, [isBusy, onClearAuthError, onGmailPress]);

  const error = localError || authError;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.center}>
        <View style={styles.wordmark} accessibilityLabel="MEEi">
          <Text style={styles.mee}>MEE</Text><Text style={styles.i}>i</Text>
        </View>
        <Text style={styles.tagline}>Social, Live Gossip Fun</Text>
        {error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View> : null}
        <Pressable
          testID="gmail-signin-button"
          accessibilityRole="button"
          accessibilityLabel="Continue With Gmail"
          accessibilityState={{ disabled: isBusy, busy: isBusy }}
          disabled={isBusy}
          onPress={handlePress}
          style={({ pressed }) => [styles.button, pressed && !isBusy && styles.pressed, isBusy && styles.disabled]}
        >
          {isBusy ? <ActivityIndicator size="large" color="#171311" /> : <GmailEnvelopeIcon size={32} />}
          <Text style={styles.buttonText}>{isBusy ? 'Connecting…' : 'Continue With Gmail'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 12 },
  wordmark: { flexDirection: 'row', alignItems: 'baseline' },
  mee: { color: '#111111', fontSize: 56, fontWeight: '900', letterSpacing: -2 },
  i: { color: '#E6B84C', fontSize: 58, fontWeight: '900', marginLeft: 1 },
  tagline: { color: '#111111', fontSize: 16, fontWeight: '700', marginTop: 7, marginBottom: 34, textAlign: 'center' },
  button: { width: '100%', minHeight: 60, borderRadius: 16, borderWidth: 1, borderColor: '#D9D9D9', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 16, elevation: 2 },
  buttonText: { color: '#111111', fontSize: 17, fontWeight: '800' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.68 },
  error: { width: '100%', borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', padding: 12, marginBottom: 14 },
  errorText: { color: '#991B1B', fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
