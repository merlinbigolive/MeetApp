import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import WebView from 'react-native-webview';
import { supabase } from './supabase';
import GamesMarqueeAdminPanel from './GamesMarqueeAdminPanel';
import GamesBirthdaySettings from './GamesBirthdaySettings';
import GamesMatchmakingSettings from './GamesMatchmakingSettings';
import gamesHtml from './gamesHtml';

type Props = {
  onPlayLudo: () => void;
  onPlayChess: () => void;
};

const BRIDGE_GAME_BUTTONS = `
(function () {
  if (window.__meeiGamesBridgeInstalled) return true;
  window.__meeiGamesBridgeInstalled = true;
  document.addEventListener('click', function (event) {
    var target = event.target;
    var button = target && target.closest ? target.closest('[data-game]') : null;
    if (!button) return;
    var game = button.getAttribute('data-game');
    if (game !== 'ludo' && game !== 'chess') return;
    event.preventDefault();
    event.stopPropagation();
    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
      window.ReactNativeWebView.postMessage(game);
    }
  }, true);
  return true;
})();
true;
`;

export default function GamesScreen({ onPlayLudo, onPlayChess }: Props) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPanelVisible, setAdminPanelVisible] = useState(false);
  const [birthdaySettingsVisible, setBirthdaySettingsVisible] = useState(false);
  const [matchmakingSettingsVisible, setMatchmakingSettingsVisible] = useState(false);

  useEffect(() => {
    let active = true;
    if (!supabase) return () => { active = false; };
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active || error) return;
      const role = String(data.user?.app_metadata?.meei_role || '');
      setIsAdmin(role === 'admin' || role === 'super_admin');
    });
    return () => { active = false; };
  }, []);

  return (
    <View style={styles.root}>
      <View style={styles.settingsBar}>
        <Pressable accessibilityRole="button" onPress={() => setMatchmakingSettingsVisible(true)} style={styles.settingsButton}>
          <Text style={styles.settingsText}>Matchmaking</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setBirthdaySettingsVisible(true)} style={styles.settingsButton}>
          <Text style={styles.settingsText}>Birthday settings</Text>
        </Pressable>
        {isAdmin ? (
          <Pressable accessibilityRole="button" onPress={() => setAdminPanelVisible(true)} style={[styles.settingsButton, styles.adminButton]}>
            <Text style={[styles.settingsText, styles.adminText]}>Marquee Admin</Text>
          </Pressable>
        ) : null}
      </View>
      <WebView
        source={{ html: gamesHtml, baseUrl: 'https://meei.local/' }}
        style={styles.webview}
        containerStyle={styles.webviewContainer}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled
        mixedContentMode="compatibility"
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        allowsInlineMediaPlayback
        injectedJavaScriptBeforeContentLoaded={BRIDGE_GAME_BUTTONS}
        onMessage={({ nativeEvent }) => {
          if (nativeEvent.data === 'ludo') onPlayLudo();
          else if (nativeEvent.data === 'chess') onPlayChess();
        }}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#8AB4F8" />
            <Text style={styles.loadingText}>Loading MEEi Games…</Text>
          </View>
        )}
        renderError={() => (
          <View style={styles.error}>
            <Text style={styles.errorTitle}>MEEi Games could not load</Text>
            <Text style={styles.errorText}>Please check your internet connection and reopen Games.</Text>
          </View>
        )}
      />
      <GamesMarqueeAdminPanel visible={adminPanelVisible} onClose={() => setAdminPanelVisible(false)} />
      <GamesBirthdaySettings visible={birthdaySettingsVisible} onClose={() => setBirthdaySettingsVisible(false)} />
      <GamesMatchmakingSettings visible={matchmakingSettingsVisible} onClose={() => setMatchmakingSettingsVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0D14' },
  settingsBar: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7, paddingHorizontal: 10, backgroundColor: '#0B0D14' },
  settingsButton: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: '#182235', borderWidth: 1, borderColor: '#34445E' },
  settingsText: { color: '#C7D7EE', fontSize: 10, fontWeight: '700' },
  adminButton: { backgroundColor: '#24334C' },
  adminText: { color: '#F6D68B' },
  webviewContainer: { flex: 1, backgroundColor: '#0B0D14' },
  webview: { flex: 1, backgroundColor: '#0B0D14' },
  loading: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#0B0D14' },
  loadingText: { color: '#D8E2F0', fontSize: 13, fontWeight: '600' },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#0B0D14' },
  errorTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginBottom: 8 },
  errorText: { color: '#AAB6C8', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
