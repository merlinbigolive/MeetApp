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

function GameCard({
  title, subtitle, players, icon, accent, children, onPress,
}: {
  title: string; subtitle: string; players: string; icon: keyof typeof Ionicons.glyphMap;
  accent: string; children: React.ReactNode; onPress: () => void;
}) {
  return (
    <View style={styles.gameCard}>
      <View style={[styles.artPanel, { backgroundColor: accent }]}>
        <View style={styles.artGlow} />
        {children}
        <View style={styles.artLabel}><Text style={styles.artLabelText}>MEEi ORIGINAL</Text></View>
      </View>
      <View style={styles.cardContent}>
        <View style={styles.cardTopLine}>
          <View style={styles.titleWrap}>
            <Text style={styles.gameTitle}>{title}</Text>
            <Text style={styles.gameSubtitle}>{subtitle}</Text>
          </View>
          <View style={styles.freePill}><Text style={styles.freeText}>FREE</Text></View>
        </View>
        <View style={styles.cardMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="people-outline" size={15} color="#9FB0C7" />
            <Text style={styles.metaText}>{players}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="chatbubble-ellipses-outline" size={15} color="#9FB0C7" />
            <Text style={styles.metaText}>Text chat</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name={icon} size={15} color="#9FB0C7" />
            <Text style={styles.metaText}>Game rules</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.playButton, pressed && styles.playPressed]}>
          <Text style={styles.playButtonText}>Play Now</Text>
          <Ionicons name="arrow-forward" size={18} color="#07111E" />
        </Pressable>
      </View>
    </View>
  );
}

export default function GamesScreen({ onPlayLudo, onPlayChess }: Props) {
  const [birthdaySettingsVisible, setBirthdaySettingsVisible] = useState(false);
  const [matchmakingSettingsVisible, setMatchmakingSettingsVisible] = useState(false);
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.brandMark}><Ionicons name="game-controller" size={22} color="#B9E2FF" /></View>
          <View style={styles.topBadge}><View style={styles.statusDot} /><Text style={styles.topBadgeText}>PLAY ZONE</Text></View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>WELCOME TO</Text>
          <Text style={styles.pageTitle}>MEEi Games</Text>
          <Text style={styles.heroCopy}>A little friendly competition makes every connection more fun.</Text>
        </View>

        <View style={styles.promiseStrip}>
          <View style={styles.promiseIcon}><Ionicons name="shield-checkmark" size={17} color="#83E0BA" /></View>
          <View style={styles.promiseTextWrap}>
            <Text style={styles.promiseTitle}>100% Free to play</Text>
            <Text style={styles.promiseSub}>No diamonds · No entry fees · No betting</Text>
          </View>
          <Ionicons name="checkmark-circle" size={19} color="#83E0BA" />
        </View>
        <View style={styles.activationNotice}>
          <Ionicons name="information-circle-outline" size={17} color="#A8D8FF" />
          <Text style={styles.activationNoticeText}>Play Now opens the secure matchmaking screen. Online matches become available after the Games backend is activated.</Text>
        </View>
        <View style={styles.settingsRow}>
          <Pressable accessibilityRole="button" onPress={() => setMatchmakingSettingsVisible(true)} style={styles.settingsAction}>
            <Ionicons name="people-outline" size={16} color="#A8D8FF" />
            <Text style={styles.settingsActionText}>Matchmaking preferences</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setBirthdaySettingsVisible(true)} style={styles.settingsAction}>
            <Ionicons name="gift-outline" size={16} color="#A8D8FF" />
            <Text style={styles.settingsActionText}>Birthday ticker</Text>
          </Pressable>
        </View>
        <GamesMatchmakingSettings visible={matchmakingSettingsVisible} onClose={() => setMatchmakingSettingsVisible(false)} />
        <GamesBirthdaySettings visible={birthdaySettingsVisible} onClose={() => setBirthdaySettingsVisible(false)} />

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Pick your game</Text>
            <Text style={styles.sectionSubtitle}>Choose a table and make your move</Text>
          </View>
          <View style={styles.countPill}><Text style={styles.countText}>02 GAMES</Text></View>
        </View>

        <GameCard
          title="Ludo"
          subtitle="Roll the dice. Race to home."
          players="4 players"
          icon="dice-outline"
          accent="#182A3C"
          onPress={onPlayLudo}
        >
          <LudoArtwork />
        </GameCard>

        <GameCard
          title="Chess"
          subtitle="Think ahead. Own the board."
          players="2 players"
          icon="trophy-outline"
          accent="#202B3A"
          onPress={onPlayChess}
        >
          <ChessArtwork />
        </GameCard>

        <View style={styles.rulesCard}>
          <View style={styles.rulesIcon}><Ionicons name="chatbubbles-outline" size={19} color="#A8D8FF" /></View>
          <View style={styles.rulesCopy}>
            <Text style={styles.rulesTitle}>Play fair. Stay connected.</Text>
            <Text style={styles.rulesText}>Text chat is available in matches. Voice and video calls are not part of MEEi Games.</Text>
          </View>
        </View>
        <Text style={styles.footer}>MEEi GAMES  ·  GOOD GAMES, GOOD CONNECTIONS</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#080D16' },
  content: { paddingHorizontal: 17, paddingTop: 14, paddingBottom: 34, gap: 17 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
