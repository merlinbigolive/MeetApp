import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import WebView from 'react-native-webview';
import gamesHtml from './gamesHtml';

type Props = {
  onPlayLudo: () => void;
  onPlayChess: () => void;
};

export default function GamesScreen(_props: Props) {
  return (
    <View style={styles.root}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0D14' },
  webviewContainer: { flex: 1, backgroundColor: '#0B0D14' },
  webview: { flex: 1, backgroundColor: '#0B0D14' },
  loading: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#0B0D14' },
  loadingText: { color: '#D8E2F0', fontSize: 13, fontWeight: '600' },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#0B0D14' },
  errorTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginBottom: 8 },
  errorText: { color: '#AAB6C8', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
