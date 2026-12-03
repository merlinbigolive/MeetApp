import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import GamesMarqueeAdminPanel from './GamesMarqueeAdminPanel';
import GamesBirthdaySettings from './GamesBirthdaySettings';
import GamesMatchmakingSettings from './GamesMatchmakingSettings';
import GamesMultiplayerRoom from './GamesMultiplayerRoom';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type GameKind = 'Ludo' | 'Chess';

const COLORS = {
  ink: '#14233B', muted: '#71819A', blue: '#2878D8', pale: '#EEF5FF',
  border: '#DCE7F5', white: '#FFFFFF', navy: '#10213B', gold: '#E8B85B',
};

export default function GamesScreen() {
  const [activeGame, setActiveGame] = useState<GameKind | null>(null);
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
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}><Text style={styles.brandWord}>MEEi</Text> Games</Text>
        </View>

        <View style={styles.heroPanel}>
          <View style={styles.heroGlow} />
          <Text style={styles.heroEyebrow}>THE GAME LOUNGE</Text>
          <Text style={styles.heroTitle}>Pick your arena.</Text>
          <Text style={styles.heroSubtitle}>Two classics. Real players. All free to play.</Text>
          <View style={styles.heroTags}>
            <Text style={styles.heroTag}>NO ENTRY FEE</Text>
            <Text style={styles.heroTag}>MULTIPLAYER</Text>
          </View>
        </View>

        <View style={styles.utilityRow}>
          <Pressable onPress={() => setMatchmakingSettingsVisible(true)} style={styles.utilityButton}>
            <Text style={styles.utilityText}>⚖️ Matchmaking preferences</Text>
          </Pressable>
          <Pressable onPress={() => setBirthdaySettingsVisible(true)} style={styles.utilityButton}>
            <Text style={styles.utilityText}>🎂 Birthday settings</Text>
          </Pressable>
          {isAdmin ? (
            <Pressable onPress={() => setAdminPanelVisible(true)} style={[styles.utilityButton, styles.adminUtilityButton]}>
              <Text style={[styles.utilityText, styles.adminUtilityText]}>Games Marquee Admin</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable onPress={() => setActiveGame('Ludo')} style={styles.gameCard} accessibilityRole="button" accessibilityLabel="Open four-player Ludo">
          <View style={[styles.cardArtwork, styles.ludoArtwork]}>
            <View style={styles.ludoMiniBoard}>
              <View style={[styles.miniQuarter, { backgroundColor: '#E85D69' }]} />
              <View style={[styles.miniQuarter, { backgroundColor: '#F1C75B' }]} />
              <View style={[styles.miniQuarter, { backgroundColor: '#4DAD83' }]} />
              <View style={[styles.miniQuarter, { backgroundColor: '#5689E8' }]} />
              <View style={styles.miniCenter}><Text style={{ fontSize: 20 }}>★</Text></View>
            </View>
            <View style={styles.artShine} />
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardTopLine}>
              <Text style={styles.cardEyebrow}>CLASSIC MULTIPLAYER</Text>
              <View style={styles.playerPill}><Text style={styles.playerPillText}>4 PLAYERS</Text></View>
            </View>
            <Text style={styles.gameName}>Ludo</Text>
            <Text style={styles.gameDescription}>Roll the dice. Race your tokens. Play together.</Text>
            <View style={styles.cardBottom}>
              <Text style={styles.freeLabel}>FREE TO PLAY</Text>
              <View style={styles.playButton}><Text style={styles.playButtonText}>Play now  ›</Text></View>
            </View>
          </View>
        </Pressable>

        <Pressable onPress={() => setActiveGame('Chess')} style={styles.gameCard} accessibilityRole="button" accessibilityLabel="Open two-player Chess">
          <View style={[styles.cardArtwork, styles.chessArtwork]}>
            <View style={styles.chessMiniBoard}>
              {Array.from({ length: 8 }).map((_, row) => Array.from({ length: 8 }).map((__, col) => (
                <View key={row + '-' + col} style={{ flex: 1, backgroundColor: (row + col) % 2 ? '#A9BED8' : '#F6F8FC', alignItems: 'center', justifyContent: 'center' }}>
                  {row < 2 && <Text style={{ fontSize: 13, color: '#172A46' }}>{['♜','♞','♝','♛','♚','♝','♞','♜'][col]}</Text>}
                  {row > 5 && <Text style={{ fontSize: 13, color: '#FFFFFF', textShadowColor: '#243B5C', textShadowRadius: 2 }}>{['♖','♘','♗','♕','♔','♗','♘','♖'][col]}</Text>}
                </View>
              )))}
            </View>
            <View style={styles.artShine} />
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardTopLine}>
              <Text style={styles.cardEyebrow}>STRATEGY & SKILL</Text>
              <View style={styles.playerPill}><Text style={styles.playerPillText}>2 PLAYERS</Text></View>
            </View>
            <Text style={styles.gameName}>Chess</Text>
            <Text style={styles.gameDescription}>Challenge a friend in a classic chess match.</Text>
            <View style={styles.cardBottom}>
              <Text style={styles.freeLabel}>FREE TO PLAY</Text>
              <View style={styles.playButton}><Text style={styles.playButtonText}>Play now  ›</Text></View>
            </View>
          </View>
        </Pressable>
        <Text style={styles.footer}>More games may be added to MEEi Games in the future.</Text>
      </ScrollView>

      <GamesMarqueeAdminPanel visible={adminPanelVisible} onClose={() => setAdminPanelVisible(false)} />
      <GamesBirthdaySettings visible={birthdaySettingsVisible} onClose={() => setBirthdaySettingsVisible(false)} />
      <GamesMatchmakingSettings visible={matchmakingSettingsVisible} onClose={() => setMatchmakingSettingsVisible(false)} />

      <GamesMultiplayerRoom game={activeGame} onClose={() => setActiveGame(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#07162B' },
  content: { padding: 17, paddingTop: 26, paddingBottom: 30, gap: 17 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 1 },
  title: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 3 },
  brandWord: { fontFamily: 'sans-serif', fontWeight: '900', letterSpacing: -1.5 },
  heroPanel: { minHeight: 142, borderRadius: 23, padding: 17, justifyContent: 'center', overflow: 'hidden', backgroundColor: '#123A70', borderWidth: 1, borderColor: '#2863A6' },
  heroGlow: { position: 'absolute', right: -36, top: -70, width: 190, height: 190, borderRadius: 95, backgroundColor: '#2878D8', opacity: 0.34 },
  heroEyebrow: { color: '#9CCBFF', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  heroTitle: { color: '#FFFFFF', fontSize: 25, fontWeight: '900', marginTop: 6 },
  heroSubtitle: { color: '#D4E6FA', fontSize: 11, marginTop: 4 },
  heroTags: { flexDirection: 'row', gap: 7, marginTop: 13 },
  heroTag: { color: '#FFFFFF', backgroundColor: '#FFFFFF20', borderColor: '#FFFFFF30', borderWidth: 1, overflow: 'hidden', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5, fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  utilityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  utilityButton: { backgroundColor: '#102A4B', borderWidth: 1, borderColor: '#244A75', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10 },
  utilityText: { color: '#B9D9FF', fontSize: 10, fontWeight: '900' },
  adminUtilityButton: { backgroundColor: '#204F83' },
  adminUtilityText: { color: '#FFFFFF' },
  gameCard: { backgroundColor: '#10243E', borderRadius: 25, borderWidth: 1, borderColor: '#23466C', overflow: 'hidden', shadowColor: '#000000', shadowOpacity: 0.28, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  cardArtwork: { height: 158, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ludoArtwork: { backgroundColor: '#163B65' }, chessArtwork: { backgroundColor: '#1C3556' },
  ludoMiniBoard: { width: 128, height: 128, borderRadius: 19, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', borderWidth: 4, borderColor: '#FFFFFF', elevation: 4 },
  miniQuarter: { width: '50%', height: '50%' },
  miniCenter: { position: 'absolute', left: '36%', top: '36%', width: '28%', height: '28%', borderRadius: 7, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  chessMiniBoard: { width: 128, height: 128, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 10, overflow: 'hidden', borderWidth: 4, borderColor: '#FFFFFF', elevation: 4 },
  artShine: { position: 'absolute', top: -70, left: -45, width: 100, height: 300, backgroundColor: '#FFFFFF22', transform: [{ rotate: '28deg' }] },
  cardBody: { padding: 16, gap: 7, backgroundColor: '#10243E' },
  cardTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardEyebrow: { color: '#8FB7E2', fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  playerPill: { backgroundColor: '#173B63', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  playerPillText: { color: '#A9D1FF', fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  gameName: { color: '#FFFFFF', fontSize: 23, fontWeight: '900' },
  gameDescription: { color: '#B4C6DC', fontSize: 12, lineHeight: 17 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7 },
  freeLabel: { color: '#70DDB2', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  playButton: { backgroundColor: '#2878D8', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10 },
  playButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  footer: { color: '#8198B5', textAlign: 'center', fontSize: 10, marginTop: 3 },
  modalPage: { flex: 1, backgroundColor: '#F4F7FC', paddingTop: 38 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 13, borderBottomWidth: 1, borderColor: COLORS.border },
  backButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#E7EFF9', alignItems: 'center', justifyContent: 'center' },
  backText: { color: COLORS.ink, fontSize: 32, lineHeight: 34, marginTop: -5 },
  modalKicker: { color: '#4D80B9', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  modalTitle: { color: COLORS.ink, fontSize: 22, fontWeight: '900' },
  gameContent: { padding: 16, paddingBottom: 30, gap: 15, alignItems: 'center' },
  marqueeWrap: { width: '100%', height: 42, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: 12, backgroundColor: '#10213B', borderWidth: 1, borderColor: '#D8B45B' },
  marqueeLabel: { height: '100%', paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8B85B', zIndex: 1 },
  marqueeLabelText: { color: '#10213B', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  marqueeViewport: { flex: 1, overflow: 'hidden', justifyContent: 'center' },
  marqueeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', width: 980 },
  marqueeUsername: { fontWeight: '900', color: '#FFD978' },
  playersRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border },
  playerSeat: { alignItems: 'center', gap: 5 },
  playerDot: { width: 13, height: 13, borderRadius: 7 },
  seatName: { color: COLORS.ink, fontSize: 10, fontWeight: '800' },
  vsText: { color: '#8C9BB0', fontSize: 11, fontWeight: '900' },
  ludoBoard: { width: '100%', aspectRatio: 1, padding: 7, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: COLORS.border },
  ludoGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 11, overflow: 'hidden' },
  ludoHome: { width: '40%', height: '40%', alignItems: 'center', justifyContent: 'center', padding: 8 },
  homeInner: { width: '90%', height: '90%', backgroundColor: '#FFFFFF', borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  tokenRow: { color: COLORS.ink, fontSize: 18, fontWeight: '900' },
  ludoTrack: { width: '20%', height: '40%', backgroundColor: '#F4F6F9', justifyContent: 'space-around', alignItems: 'center', borderWidth: 1, borderColor: '#DCE4EF' },
  trackText: { color: '#8B9AB0', fontSize: 9 },
  ludoCenter: { width: '20%', height: '20%', backgroundColor: '#E8B85B', alignItems: 'center', justifyContent: 'center' },
  centerStar: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  diceRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', padding: 12, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border },
  turnText: { color: COLORS.ink, fontSize: 13, fontWeight: '900' },
  diceButton: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.navy, borderRadius: 13, paddingHorizontal: 17, paddingVertical: 7, minWidth: 92 },
  diceFace: { color: '#FFFFFF', fontSize: 26 },
  diceLabel: { color: '#FFFFFF', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  chessBoard: { width: '100%', aspectRatio: 1, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 10, overflow: 'hidden', borderWidth: 3, borderColor: '#FFFFFF', elevation: 3 },
  chessSquare: { width: '12.5%', height: '12.5%', alignItems: 'center', justifyContent: 'center' },
  hint: { color: COLORS.muted, fontSize: 11 },
  chatPanel: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1, borderColor: COLORS.border, padding: 14, gap: 12, shadowColor: '#23466F', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  chatHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chatTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '900' },
  chatOnly: { color: '#3C8B70', backgroundColor: '#E9F7F1', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  messageList: { maxHeight: 145, minHeight: 58 },
  emptyChat: { color: '#8795A9', fontSize: 11, paddingVertical: 14, textAlign: 'center' },
  message: { color: COLORS.ink, fontSize: 12, lineHeight: 17 },
  messageUser: { color: '#2C70B7', fontWeight: '900' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, color: COLORS.ink, fontSize: 12, backgroundColor: '#F8FAFD' },
  sendButton: { backgroundColor: COLORS.navy, borderRadius: 12, paddingHorizontal: 15, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  disclaimer: { color: '#8795A9', fontSize: 10, lineHeight: 15, textAlign: 'center', paddingHorizontal: 8 },
});
