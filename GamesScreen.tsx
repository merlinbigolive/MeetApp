import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase';
import GamesMarqueeAdminPanel from './GamesMarqueeAdminPanel';
import GamesBirthdaySettings from './GamesBirthdaySettings';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

type GameKind = 'Ludo' | 'Chess';
type Message = { id: number; username: string; body: string };

const COLORS = {
  ink: '#14233B', muted: '#71819A', blue: '#2878D8', pale: '#EEF5FF',
  border: '#DCE7F5', white: '#FFFFFF', navy: '#10213B', gold: '#E8B85B',
};

const initialChess = [
  ['♜','♞','♝','♛','♚','♝','♞','♜'],
  ['♟','♟','♟','♟','♟','♟','♟','♟'],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['','','','','','','',''],
  ['♙','♙','♙','♙','♙','♙','♙','♙'],
  ['♖','♘','♗','♕','♔','♗','♘','♖'],
];


type MarqueeItem = {
  item_id: string;
  item_type: 'birthday' | 'admin';
  username: string | null;
  country_flag: string | null;
  message: string | null;
};

function GameAnnouncementMarquee({ gameType }: { gameType: 'ludo' | 'chess' }) {
  const offset = useRef(new Animated.Value(360)).current;
  const [items, setItems] = useState<MarqueeItem[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) return;
      const { data, error } = await supabase.functions.invoke('games-marquee', {
        body: { action: 'feed', game_type: gameType },
      });
      if (!active) return;
      if (!error && Array.isArray(data?.items)) setItems(data.items);
    };
    void load();
    const interval = setInterval(() => { void load(); }, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [gameType]);

  const fallback = '🎂 Birthday wishes and MEEi announcements';
  const tickerItems = useMemo(() => {
    const birthdays = items.filter(item => item.item_type === 'birthday');
    const announcements = items.filter(item => item.item_type === 'admin');
    const ordered: MarqueeItem[] = [];
    const total = Math.max(birthdays.length, announcements.length);
    for (let index = 0; index < total; index += 1) {
      if (birthdays[index]) ordered.push(birthdays[index]);
      if (announcements[index]) ordered.push(announcements[index]);
    }
    return ordered;
  }, [items]);
  const textLength = tickerItems.length
    ? tickerItems.reduce((total, item) => total + (item.item_type === 'birthday'
      ? (item.username?.length || 0) + 28
      : (item.message?.length || 0) + 12), 0)
    : fallback.length;
  const tickerWidth = Math.max(420, textLength * 8);
  const tickerKey = tickerItems.map(item => [item.item_id, item.item_type, item.username, item.country_flag, item.message].join(':')).join('|');

  useEffect(() => {
    offset.setValue(360);
    const animation = Animated.loop(Animated.timing(offset, {
      toValue: -tickerWidth,
      duration: Math.max(12000, tickerWidth * 22),
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    animation.start();
    return () => animation.stop();
  }, [offset, tickerWidth, tickerKey]);

  return (
    <View style={styles.marqueeWrap} accessibilityLabel="Birthday and admin announcement marquee">
      <View style={styles.marqueeLabel}><Text style={styles.marqueeLabelText}>MEEi</Text></View>
      <View style={styles.marqueeViewport}>
        <Animated.Text numberOfLines={1} style={[styles.marqueeText, { width: tickerWidth, transform: [{ translateX: offset }] }]}>
          {tickerItems.length === 0 ? fallback : tickerItems.map((item, index) => (
            <Text key={item.item_id || index}>
              {item.item_type === 'birthday' ? (
                <Text>🎂 Happy Birthday, <Text style={styles.marqueeUsername}>@{item.username || 'MEEi member'}</Text> {item.country_flag || '🌐'}　•　</Text>
              ) : (
                <Text>📢 {item.message || ''}　•　</Text>
              )}
            </Text>
          ))}
        </Animated.Text>
      </View>
    </View>
  );
}

export default function GamesScreen({ username = 'You' }: { username?: string }) {
  const [activeGame, setActiveGame] = useState<GameKind | null>(null);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Record<GameKind, Message[]>>({ Ludo: [], Chess: [] });
  const [dice, setDice] = useState(6);
  const [chess, setChess] = useState(initialChess);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPanelVisible, setAdminPanelVisible] = useState(false);
  const [birthdaySettingsVisible, setBirthdaySettingsVisible] = useState(false);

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

  const sendMessage = () => {
    const body = draft.trim();
    if (!body || !activeGame) return;
    setMessages(prev => ({ ...prev, [activeGame]: [...prev[activeGame], { id: Date.now(), username, body }] }));
    setDraft('');
  };

  const boardRows = useMemo(() => chess, [chess]);

  const renderChat = (kind: GameKind) => (
    <View style={styles.chatPanel}>
      <View style={styles.chatHeading}>
        <Text style={styles.chatTitle}>Game chat</Text>
        <Text style={styles.chatOnly}>TEXT ONLY</Text>
      </View>
      <ScrollView style={styles.messageList} contentContainerStyle={{ gap: 9 }} nestedScrollEnabled>
        {messages[kind].length === 0
          ? <Text style={styles.emptyChat}>Messages from players will appear here.</Text>
          : messages[kind].map(message => (
            <Text key={message.id} style={styles.message}><Text style={styles.messageUser}>{message.username}: </Text>{message.body}</Text>
          ))}
      </ScrollView>
      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message…"
          placeholderTextColor="#8A98AD"
          style={styles.input}
          maxLength={300}
          returnKeyType="send"
          onSubmitEditing={sendMessage}
        />
        <Pressable onPress={sendMessage} style={styles.sendButton} accessibilityRole="button" accessibilityLabel="Send chat message">
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </View>
  );

  const openGame = (kind: GameKind) => {
    setDraft('');
    setActiveGame(kind);
  };

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>PLAY TOGETHER</Text>
            <Text style={styles.title}>Games</Text>
            <Text style={styles.subtitle}>Choose a game and invite your friends.</Text>
          </View>
          <View style={styles.headerBadge}><Text style={styles.headerBadgeText}>MEEi</Text></View>
        </View>

        <View style={styles.utilityRow}>
          <Pressable onPress={() => setBirthdaySettingsVisible(true)} style={styles.utilityButton}>
            <Text style={styles.utilityText}>🎂 Birthday settings</Text>
          </Pressable>
          {isAdmin ? (
            <Pressable onPress={() => setAdminPanelVisible(true)} style={[styles.utilityButton, styles.adminUtilityButton]}>
              <Text style={[styles.utilityText, styles.adminUtilityText]}>Games Marquee Admin</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable onPress={() => openGame('Ludo')} style={styles.gameCard} accessibilityRole="button" accessibilityLabel="Open four-player Ludo">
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

        <Pressable onPress={() => openGame('Chess')} style={styles.gameCard} accessibilityRole="button" accessibilityLabel="Open two-player Chess">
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

      <Modal visible={!!activeGame} animationType="slide" onRequestClose={() => setActiveGame(null)}>
        <View style={styles.modalPage}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setActiveGame(null)} style={styles.backButton}><Text style={styles.backText}>‹</Text></Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalKicker}>MEEi GAMES</Text>
              <Text style={styles.modalTitle}>{activeGame || 'Game'}</Text>
            </View>
            <View style={styles.playerPill}><Text style={styles.playerPillText}>{activeGame === 'Ludo' ? '4 PLAYERS' : '2 PLAYERS'}</Text></View>
          </View>
          <ScrollView contentContainerStyle={styles.gameContent}>
            {activeGame === 'Ludo' ? (
              <>
                <View style={styles.playersRow}>
                  {['Red','Yellow','Green','Blue'].map((name, index) => <View key={name} style={styles.playerSeat}>
                    <View style={[styles.playerDot, { backgroundColor: ['#E85D69','#E8BB4E','#45A77C','#5689E8'][index] }]} />
                    <Text style={styles.seatName}>{name}</Text>
                  </View>)}
                </View>
                <View style={styles.ludoBoard}>
                  <View style={styles.ludoGrid}>
                    <View style={[styles.ludoHome, { backgroundColor: '#E85D69' }]}><View style={styles.homeInner}><Text style={styles.tokenRow}>●　●</Text><Text style={styles.tokenRow}>●　●</Text></View></View>
                    <View style={styles.ludoTrack}><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text></View>
                    <View style={[styles.ludoHome, { backgroundColor: '#E8BB4E' }]}><View style={styles.homeInner}><Text style={styles.tokenRow}>●　●</Text><Text style={styles.tokenRow}>●　●</Text></View></View>
                    <View style={styles.ludoTrack}><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text></View>
                    <View style={styles.ludoCenter}><Text style={styles.centerStar}>★</Text></View>
                    <View style={styles.ludoTrack}><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text></View>
                    <View style={[styles.ludoHome, { backgroundColor: '#5689E8' }]}><View style={styles.homeInner}><Text style={styles.tokenRow}>●　●</Text><Text style={styles.tokenRow}>●　●</Text></View></View>
                    <View style={styles.ludoTrack}><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text><Text style={styles.trackText}>□　□　□</Text></View>
                    <View style={[styles.ludoHome, { backgroundColor: '#45A77C' }]}><View style={styles.homeInner}><Text style={styles.tokenRow}>●　●</Text><Text style={styles.tokenRow}>●　●</Text></View></View>
                  </View>
                </View>
                <View style={styles.diceRow}>
                  <Text style={styles.turnText}>Your turn</Text>
                  <Pressable onPress={() => setDice(1 + Math.floor(Math.random() * 6))} style={styles.diceButton}><Text style={styles.diceFace}>{['⚀','⚁','⚂','⚃','⚄','⚅'][dice - 1]}</Text><Text style={styles.diceLabel}>ROLL DICE</Text></Pressable>
                </View>
              </>
            ) : activeGame === 'Chess' ? (
              <>
                <View style={styles.playersRow}>
                  <View style={styles.playerSeat}><View style={[styles.playerDot, { backgroundColor: '#263B5B' }]} /><Text style={styles.seatName}>Black</Text></View>
                  <Text style={styles.vsText}>VS</Text>
                  <View style={styles.playerSeat}><View style={[styles.playerDot, { backgroundColor: '#F0F3F8', borderWidth: 1, borderColor: COLORS.border }]} /><Text style={styles.seatName}>White</Text></View>
                </View>
                <View style={styles.chessBoard}>
                  {boardRows.map((row, r) => row.map((piece, c) => (
                    <Pressable key={r + '-' + c} onPress={() => {
                      if (!selected) { if (piece) setSelected([r,c]); return; }
                      const next = chess.map(line => [...line]);
                      next[r][c] = next[selected[0]][selected[1]];
                      next[selected[0]][selected[1]] = '';
                      setChess(next);
                      setSelected(null);
                    }} style={[styles.chessSquare, { backgroundColor: (r+c)%2 ? '#7794B8' : '#E8EEF6', borderWidth: selected?.[0] === r && selected?.[1] === c ? 3 : 0, borderColor: '#E8B85B' }]}>
                      <Text style={{ fontSize: 29, color: piece === piece.toUpperCase() ? '#FFFFFF' : '#1C2C45', textShadowColor: piece === piece.toUpperCase() ? '#203B5F' : 'transparent', textShadowRadius: 2 }}>{piece}</Text>
                    </Pressable>
                  )))}
                </View>
                <Text style={styles.hint}>Tap a piece, then tap its destination square.</Text>
              </>
            ) : null}
            {activeGame ? renderChat(activeGame) : null}
            <Text style={styles.disclaimer}>Game preview interface. Online matchmaking, shared game state and cross-user chat require the multiplayer service connection.</Text>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2F6FC' },
  content: { padding: 18, paddingTop: 28, paddingBottom: 34, gap: 19 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  kicker: { color: '#3B7EC9', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  title: { color: COLORS.ink, fontSize: 32, fontWeight: '900', marginTop: 3 },
  subtitle: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  headerBadge: { width: 54, height: 54, borderRadius: 19, backgroundColor: '#0B2342', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#6BA8E8', shadowColor: '#2878D8', shadowOpacity: 0.18, shadowRadius: 12, elevation: 3 },
  headerBadgeText: { color: '#DCEBFF', fontSize: 15, fontWeight: '900', letterSpacing: 1.5 },
  utilityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  utilityButton: { backgroundColor: '#EAF2FC', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10 },
  utilityText: { color: '#2B6EB8', fontSize: 10, fontWeight: '900' },
  adminUtilityButton: { backgroundColor: '#10213B' },
  adminUtilityText: { color: '#FFFFFF' },
  gameCard: { backgroundColor: COLORS.white, borderRadius: 30, borderWidth: 1, borderColor: '#D4E3F5', overflow: 'hidden', shadowColor: '#173B68', shadowOpacity: 0.15, shadowRadius: 22, shadowOffset: { width: 0, height: 9 }, elevation: 5 },
  cardArtwork: { height: 166, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ludoArtwork: { backgroundColor: '#DCEBFA' }, chessArtwork: { backgroundColor: '#E5ECF6' },
  ludoMiniBoard: { width: 128, height: 128, borderRadius: 19, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', borderWidth: 4, borderColor: '#FFFFFF', elevation: 4 },
  miniQuarter: { width: '50%', height: '50%' },
  miniCenter: { position: 'absolute', left: '36%', top: '36%', width: '28%', height: '28%', borderRadius: 7, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  chessMiniBoard: { width: 128, height: 128, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 10, overflow: 'hidden', borderWidth: 4, borderColor: '#FFFFFF', elevation: 4 },
  artShine: { position: 'absolute', top: -70, left: -45, width: 100, height: 300, backgroundColor: '#FFFFFF22', transform: [{ rotate: '28deg' }] },
  cardBody: { padding: 18, gap: 8 },
  cardTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardEyebrow: { color: '#6C7F99', fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  playerPill: { backgroundColor: '#EAF2FC', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  playerPillText: { color: '#2B6EB8', fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  gameName: { color: COLORS.ink, fontSize: 23, fontWeight: '900' },
  gameDescription: { color: COLORS.muted, fontSize: 12, lineHeight: 17 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7 },
  freeLabel: { color: '#34856C', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  playButton: { backgroundColor: '#0B2342', borderRadius: 14, paddingHorizontal: 17, paddingVertical: 11, borderWidth: 1, borderColor: '#315B89' },
  playButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  footer: { color: '#8492A6', textAlign: 'center', fontSize: 10, marginTop: 3 },
  modalPage: { flex: 1, backgroundColor: '#F2F6FC', paddingTop: 38 },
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
  ludoBoard: { width: '100%', aspectRatio: 1, padding: 9, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D4E3F5', shadowColor: '#183B64', shadowOpacity: 0.1, shadowRadius: 16, elevation: 3 },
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
  chatPanel: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 26, borderWidth: 1, borderColor: '#D4E3F5', padding: 16, gap: 13, shadowColor: '#23466F', shadowOpacity: 0.1, shadowRadius: 17, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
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
