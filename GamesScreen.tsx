import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GamesBirthdaySettings from './GamesBirthdaySettings';
import GamesMatchmakingSettings from './GamesMatchmakingSettings';

type Props = {
  onPlayLudo: () => void;
  onPlayChess: () => void;
};

function LudoArtwork() {
  const colors = ['#FF647C', '#F4F6FC', '#F4C85A', '#F4F6FC', '#F4F6FC', '#F4F6FC', '#65D6A3', '#F4F6FC', '#69AFFF'];
  return (
    <View style={styles.ludoBoard}>
      {colors.map((color, index) => (
        <View key={index} style={[styles.ludoCell, { backgroundColor: color }]}>
          {index === 0 || index === 2 || index === 6 || index === 8 ? (
            <View style={[styles.ludoHome, { borderColor: color }]}>
              <View style={styles.ludoDot} />
            </View>
          ) : null}
        </View>
      ))}
      <View style={styles.ludoCenter}>
        <Ionicons name="dice-outline" size={35} color="#102033" />
      </View>
    </View>
  );
}

function ChessArtwork() {
  const pieces = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜', '♟', '♟', '♟', '♟', '♟', '♟', '♟', '♟'];
  return (
    <View style={styles.chessBoard}>
      {Array.from({ length: 64 }, (_, index) => {
        const row = Math.floor(index / 8);
        const col = index % 8;
        const piece = row === 0 ? pieces[col] : row === 1 ? pieces[col + 8] : row === 6 ? '♙' : row === 7 ? ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖'][col] : '';
        return (
          <View key={index} style={[styles.chessSquare, (row + col) % 2 === 0 ? styles.chessLight : styles.chessDark]}>
            {piece ? <Text style={[styles.chessPiece, row < 2 ? styles.blackPiece : styles.whitePiece]}>{piece}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function GameCard({ title, subtitle, players, icon, accent, children, onPress }: {
  title: string; subtitle: string; players: string; icon: keyof typeof Ionicons.glyphMap;
  accent: string; children: React.ReactNode; onPress: () => void;
}) {
  const isLudo = title.toLowerCase() === 'ludo';
  return (
    <View style={styles.gameCard}>
      <View style={[styles.artPanel, { backgroundColor: accent, minHeight: 150, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }]}>
        <View style={{ flex: 1, paddingRight: 8, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <View style={{ backgroundColor: isLudo ? '#7F1D3D' : '#164E63', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 }}><Text style={{ color: '#F8FAFC', fontSize: 10, fontWeight: '800' }}>{players.toUpperCase()}</Text></View>
            <View style={{ backgroundColor: '#14532D', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 }}><Text style={{ color: '#BBF7D0', fontSize: 10, fontWeight: '900' }}>FREE</Text></View>
          </View>
          <Text style={{ color: '#FFFFFF', fontSize: 25, fontWeight: '900', letterSpacing: 1.2 }}>{title.toUpperCase()}</Text>
          <Text style={{ color: '#E2E8F0', fontSize: 11, lineHeight: 16 }}>{subtitle}</Text>
        </View>
        <View style={{ width: 112, height: 112, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      </View>
      <View style={[styles.cardContent, { padding: 15 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#E5EDF8', fontSize: 11, fontWeight: '800' }}>{players} · FREE</Text>
            <Text style={{ color: '#94A3B8', fontSize: 10, marginTop: 3 }}>{isLudo ? 'Roll 6 to enter, capture and reach home.' : 'Legal moves, checkmate and draw rules.'}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.playButton, { minWidth: 112, backgroundColor: isLudo ? '#E11D48' : '#6366F1' }, pressed && styles.playPressed]}>
            <Text style={styles.playButtonText}>{isLudo ? 'Play Ludo' : 'Play Chess'}</Text>
            <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
}

export default function GamesScreen({ onPlayLudo, onPlayChess }: Props) {
  const [birthdaySettingsVisible, setBirthdaySettingsVisible] = useState(false);
  const [matchmakingSettingsVisible, setMatchmakingSettingsVisible] = useState(false);
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.pageTitle}>MEEi Games</Text>
          <View style={{ backgroundColor: 'rgba(245,158,11,0.13)', borderColor: 'rgba(251,191,36,0.35)', borderWidth: 1, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 }}>
            <Text style={{ color: '#FBBF24', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 }}>UI / DEMO PROTOTYPE</Text>
          </View>
        </View>
        <View style={{ backgroundColor: '#171B29', borderColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderRadius: 17, padding: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 9 }}>
          <Text style={{ color: '#C4B5FD', backgroundColor: '#38265C', borderRadius: 7, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 4, fontSize: 9, fontWeight: '900' }}>FREE PLAY</Text>
          <Text style={{ flex: 1, color: '#A1A1AA', fontSize: 10, lineHeight: 15 }}>Ludo and Chess are free. No diamonds, entry fees, betting, voice or video calls.</Text>
        </View>
        <GameCard title="Ludo" subtitle="Classic 4-colour token race with safe squares, captures, home stretch and dice turns." players="4 Players" icon="dice-outline" accent="#24172F" onPress={onPlayLudo}><LudoArtwork /></GameCard>
        <GameCard title="Chess" subtitle="Full chess rules: castling, en passant, promotion, checkmate, draws and resign." players="2 Players" icon="trophy-outline" accent="#17243A" onPress={onPlayChess}><ChessArtwork /></GameCard>
        <Text style={{ color: '#717B8D', textAlign: 'center', fontSize: 10, paddingTop: 3 }}>More games may be added to MEEi Games in the future.</Text>
        <GamesMatchmakingSettings visible={matchmakingSettingsVisible} onClose={() => setMatchmakingSettingsVisible(false)} />
        <GamesBirthdaySettings visible={birthdaySettingsVisible} onClose={() => setBirthdaySettingsVisible(false)} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#080D16' },
  content: { paddingHorizontal: 17, paddingTop: 14, paddingBottom: 34, gap: 17 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 42 },
  brandMark: { width: 43, height: 43, borderRadius: 14, backgroundColor: '#14263A', borderWidth: 1, borderColor: '#294560', alignItems: 'center', justifyContent: 'center' },
  topBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#14251F', borderColor: '#29483B', borderWidth: 1, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 30 },
  statusDot: { width: 6, height: 6, borderRadius: 4, backgroundColor: '#83E0BA' },
  topBadgeText: { color: '#A9DCC8', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  hero: { paddingTop: 5, paddingBottom: 1, gap: 5 },
  eyebrow: { color: '#83BDE8', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  pageTitle: { color: '#F5F8FE', fontSize: 30, fontWeight: '900', fontFamily: 'serif', letterSpacing: 2.8 },
  heroCopy: { color: '#9BAAC0', fontSize: 12, lineHeight: 18, maxWidth: 300 },
  promiseStrip: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 15, backgroundColor: '#10231F', borderWidth: 1, borderColor: '#25483D' },
  activationNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 11, paddingVertical: 10, borderRadius: 12, backgroundColor: '#122235', borderWidth: 1, borderColor: '#29445F' },
  activationNoticeText: { flex: 1, color: '#AFC6DE', fontSize: 10, lineHeight: 15 },
  settingsRow: { flexDirection: 'row', gap: 9 },
  settingsAction: { flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8, borderRadius: 11, backgroundColor: '#122235', borderWidth: 1, borderColor: '#29445F' },
  settingsActionText: { color: '#C7DDF2', fontSize: 9, fontWeight: '800', flexShrink: 1 },

  promiseIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#19372F', alignItems: 'center', justifyContent: 'center' },
  promiseTextWrap: { flex: 1, gap: 2 },
  promiseTitle: { color: '#C8F0DF', fontSize: 12, fontWeight: '900' },
  promiseSub: { color: '#91BBAA', fontSize: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionTitle: { color: '#F4F7FC', fontSize: 18, fontWeight: '900' },
  sectionSubtitle: { color: '#8798AE', fontSize: 10, marginTop: 3 },
  countPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, backgroundColor: '#17263A', borderWidth: 1, borderColor: '#2A405B' },
  countText: { color: '#A9CFF0', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  gameCard: { borderRadius: 21, overflow: 'hidden', backgroundColor: '#111A27', borderWidth: 1, borderColor: '#26374C' },
  artPanel: { height: 160, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  artGlow: { position: 'absolute', width: 220, height: 130, borderRadius: 110, backgroundColor: '#456B8C', opacity: 0.17, transform: [{ rotate: '-18deg' }] },
  artLabel: { position: 'absolute', right: 12, top: 12, backgroundColor: 'rgba(5,12,22,0.62)', borderWidth: 1, borderColor: '#50647A', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7 },
  artLabelText: { color: '#C3D4E8', fontSize: 8, fontWeight: '900', letterSpacing: 1.1 },
  ludoBoard: { width: 118, height: 118, borderWidth: 3, borderColor: '#E7EEF8', borderRadius: 13, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', elevation: 7 },
  ludoCell: { width: '33.333%', height: '33.333%', alignItems: 'center', justifyContent: 'center' },
  ludoHome: { width: 22, height: 22, borderWidth: 2, borderRadius: 7, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  ludoDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#27384D' },
  ludoCenter: { position: 'absolute', left: 39, top: 39, width: 34, height: 34, borderRadius: 11, backgroundColor: '#F4F7FC', alignItems: 'center', justifyContent: 'center' },
  chessBoard: { width: 128, height: 128, borderWidth: 2, borderColor: '#E7EEF8', borderRadius: 5, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', elevation: 7 },
  chessSquare: { width: '12.5%', height: '12.5%', alignItems: 'center', justifyContent: 'center' },
  chessLight: { backgroundColor: '#DCE6F3' },
  chessDark: { backgroundColor: '#66809D' },
  chessPiece: { fontSize: 13, fontWeight: '900', includeFontPadding: false },
  blackPiece: { color: '#172337' },
  whitePiece: { color: '#FFFFFF', textShadowColor: '#26364A', textShadowRadius: 2 },
  cardContent: { padding: 15, gap: 12 },
  cardTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleWrap: { gap: 3 },
  gameTitle: { color: '#F4F7FC', fontSize: 21, fontWeight: '900' },
  gameSubtitle: { color: '#9AAAC0', fontSize: 11 },
  freePill: { backgroundColor: '#17382F', borderWidth: 1, borderColor: '#2D6552', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6 },
  freeText: { color: '#9DE7C6', fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { color: '#A4B4C9', fontSize: 10, fontWeight: '700' },
  playButton: { minHeight: 46, borderRadius: 13, backgroundColor: '#A8D8FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  playPressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  playButtonText: { color: '#07111E', fontSize: 13, fontWeight: '900' },
  rulesCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 13, borderRadius: 15, backgroundColor: '#121E2D', borderWidth: 1, borderColor: '#253A51' },
  rulesIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#1A3048', alignItems: 'center', justifyContent: 'center' },
  rulesCopy: { flex: 1, gap: 4 },
  rulesTitle: { color: '#DDEBFA', fontSize: 11, fontWeight: '900' },
  rulesText: { color: '#95A8BF', fontSize: 10, lineHeight: 16 },
  footer: { color: '#667990', fontSize: 8, fontWeight: '900', letterSpacing: 1.3, textAlign: 'center', marginTop: 1 },
});
